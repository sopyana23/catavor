package services

import (
	"fmt"
	"runtime/debug"

	"github.com/rs/zerolog/log"
)

// SafeGo launches a background goroutine guarded against panics, logging stack details and alerting Telegram.
func SafeGo(taskName string, fn func()) {
	if fn == nil {
		return
	}
	go func() {
		defer RecoverAndAlert("goroutine:"+taskName, nil)
		fn()
	}()
}

// GuardCycle executes fn while converting panics into errors and alerting Telegram on any failure or panic.
func GuardCycle(taskName string, fn func() error) (err error) {
	if fn == nil {
		return nil
	}
	defer RecoverAndAlert("worker:"+taskName, &err)
	err = fn()
	if err != nil {
		log.Error().Err(err).Str("worker", taskName).Msg("Background cycle failed")
		NotifyTelegramSystemError("worker:"+taskName, err.Error())
	}
	return err
}

// RecoverAndAlert catches panics inside workers/goroutines, records logs, optionally sets errOut, and notifies Telegram.
func RecoverAndAlert(source string, errOut *error) {
	if r := recover(); r != nil {
		stack := truncateTextForAlert(string(debug.Stack()), 320)
		log.Error().
			Interface("panic", r).
			Str("source", source).
			Str("stack", stack).
			Msg("Recovered panic in background execution")
		if errOut != nil {
			*errOut = fmt.Errorf("panic (%s): %v", source, r)
		}
		NotifyTelegramSystemError("panic:"+source, fmt.Sprintf("%v | %s", r, stack))
	}
}
