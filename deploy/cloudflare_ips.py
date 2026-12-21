"""Weekly Catavor Caddy sync. Fetchers and publisher run as separate non-root users."""
import copy
import http.client
import ipaddress
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import tempfile
import time

CADDY = Path("/etc/caddy")
INCLUDE = "catavor-edge/cloudflare-ips.caddy"
SERVERS = "/config/apps/http/servers"
MAX_BYTES = 8192


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def request(connection, method, path, body=None, headers=None, limit=MAX_BYTES):
    try:
        connection.request(method, path, body, headers or {})
        response = connection.getresponse()
        require(response.status in (200, 204), f"HTTP {response.status}")
        data = response.read(limit + 1)
        require(len(data) <= limit, "oversized response")
        return data, response.getheader("Etag")
    finally:
        connection.close()


def official(host, path):
    # No redirects, environment proxies, cookies, or operator-supplied URLs.
    data, _ = request(http.client.HTTPSConnection(host, timeout=12), "GET", path)
    return data.decode("ascii")


def canonical(tokens):
    require(isinstance(tokens, list) and len(tokens) <= 30, "invalid list")
    found = {4: [], 6: []}
    for token in tokens:
        require(isinstance(token, str) and re.fullmatch(r"[0-9a-f:.]+/[0-9]{1,3}", token),
                "invalid CIDR syntax")
        net = ipaddress.ip_network(token, strict=True)
        require(str(net) == token and net.is_global and not net.is_multicast
                and net.prefixlen >= (8 if net.version == 4 else 16), "invalid public subnet")
        require(not any(net.overlaps(other) for other in found[net.version]), "overlap")
        found[net.version].append(net)
    require(12 <= len(found[4]) <= 20 and 5 <= len(found[6]) <= 10, "unexpected counts")
    return sorted(map(str, found[4])) + sorted(map(str, found[6]))


def candidate(source):
    return Path("/run/catavor-cf-" + source) / "ranges"


def sync_directory(directory):
    fd = os.open(directory, os.O_DIRECTORY | os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def write_atomic(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(data)
            f.flush()
            os.fchmod(f.fileno(), 0o644)
            os.fsync(f.fileno())
            os.replace(tmp, path)
            sync_directory(path.parent)
        finally:
            tmp.unlink(missing_ok=True)


def fetch(source):
    path = candidate(source)
    path.unlink(missing_ok=True)
    if source == "api":
        raw = json.loads(official("api.cloudflare.com", "/client/v4/ips"))
        require(raw["success"] is True, "Cloudflare API error")
        v4, v6 = raw["result"]["ipv4_cidrs"], raw["result"]["ipv6_cidrs"]
    else:
        v4, v6 = [official("www.cloudflare.com", "/ips-v" + family).splitlines()
                  for family in ("4", "6")]
    ranges = canonical(v4 + v6)
    require(all(":" not in s for s in v4) and all(":" in s for s in v6), "wrong family")
    write_atomic(path, "\n".join(ranges).encode("ascii"))
    print(f"source={source} uid={os.geteuid()} ranges={len(ranges)}")


def read_public(path, fresh=False):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as f:
        meta = os.fstat(f.fileno())
        require(stat.S_ISREG(meta.st_mode) and meta.st_nlink == 1
                and not meta.st_mode & 0o022 and meta.st_uid == path.parent.stat().st_uid
                and path.resolve() == path, "unsafe input")
        if fresh:
            require(0 <= time.time() - meta.st_mtime < 120, "stale download")
        data = f.read(MAX_BYTES + 1)
        require(len(data) <= MAX_BYTES, "oversized file")
        return data


def agreed_ranges():
    web, api = [canonical(read_public(candidate(k), True).decode("ascii").splitlines())
                for k in ("web", "api")]
    require(web == api, "Cloudflare lists disagree")
    return web


def render(ranges):
    return ("{args[:]} " + " ".join(ranges) + "\n").encode("ascii")


def adapt():
    result = subprocess.run(["/usr/bin/caddy", "adapt", "--adapter", "caddyfile",
                             "--config", str(CADDY / "Caddyfile")],
                            capture_output=True, check=True, timeout=8)
    return json.loads(result.stdout)["apps"]["http"]["servers"]


def updated_servers(current, old, new):
    servers = copy.deepcopy(current)
    counts = {"trusted_proxies": 0, "remote_ip": 0}

    def visit(obj):
        if isinstance(obj, list):
            for item in obj:
                visit(item)
        if isinstance(obj, dict):
            for key, value in obj.items():
                if key in counts and isinstance(value, dict):
                    prefix = [] if key == "trusted_proxies" else ["127.0.0.1", "::1"]
                    if value.get("ranges") == prefix + old:
                        value["ranges"] = prefix + new
                        counts[key] += 1
                visit(value)

    visit(servers)
    require(counts == {"trusted_proxies": 1, "remote_ip": 2}, "unexpected HTTP matchers")
    return servers


def read_servers():
    data, tag = request(http.client.HTTPConnection("127.0.0.1", 2019, timeout=4),
                        "GET", SERVERS, limit=4 * 1024 * 1024)
    require(tag, "missing Caddy ETag")
    return json.loads(data), tag


def patch_servers(servers, tag):
    # Caddy validates before switching. Never send the TLS config or reload via sudo.
    request(http.client.HTTPConnection("127.0.0.1", 2019, timeout=12),
            "PATCH", SERVERS, json.dumps(servers).encode(),
            {"If-Match": tag, "Content-Type": "application/json"})


def healthy():
    for port in (8000, 8001):
        for endpoint, status in (("/healthz", "ok"), ("/readyz", "ready")):
            data, _ = request(http.client.HTTPConnection("127.0.0.1", port, timeout=2),
                              "GET", endpoint)
            require(json.loads(data)["status"] == status, "backend health check failed")


def publish(new, check=False):
    path = CADDY / INCLUDE
    original = read_public(path)
    old = canonical(original.decode("ascii").split()[1:])
    require(original == render(old), "unexpected snippet")
    current, tag = read_servers()
    require(adapt() == current, "disk and active HTTP settings differ")
    updated = updated_servers(current, old, new)
    healthy()
    if check or old == new:
        print(f"uid={os.geteuid()} unchanged={old == new} ranges={len(new)} check={check}")
        return
    replacement = render(new)
    write_atomic(path.with_suffix(".previous"), original)
    try:
        write_atomic(path, replacement)
        require(adapt() == updated, "unrelated configuration change")
        patch_servers(updated, tag)
        require(read_servers()[0] == updated, "activation mismatch")
        healthy()
    except Exception:
        disk = read_public(path)
        require(disk in (replacement, original), "concurrent file edit")
        if disk == replacement:
            write_atomic(path, original)
        live, rollback_tag = read_servers()
        if live == updated:
            patch_servers(current, rollback_tag)
        require(read_servers()[0] == current, "review concurrent Caddy change")
        healthy()
        print("previous configuration verified", file=sys.stderr)
        raise
    print(f"uid={os.geteuid()} ranges={len(new)} applied")


def main(action):
    require(os.geteuid() != 0, "root is not permitted")
    if action in ("web", "api"):
        fetch(action)
    elif action in ("publish", "check"):
        publish(agreed_ranges(), check=action == "check")
    else:
        raise ValueError("unknown action")


if __name__ == "__main__":
    try:
        main(sys.argv[1])
    except Exception as exc:
        # Never log downloaded bodies, Caddy settings or error responses.
        detail = str(exc) if type(exc) is ValueError else type(exc).__name__
        sys.exit(f"Cloudflare update aborted: {detail[:96]}")
