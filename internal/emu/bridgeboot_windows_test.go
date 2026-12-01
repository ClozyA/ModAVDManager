//go:build windows

package emu

import (
	"context"
	"os"
	"testing"

	"modavd/internal/errs"
)

func TestDeleteAndStopDuringBridgeBootGap(t *testing.T) {
	const index = 3
	m := New(managerTestRoot(t, index), nil)
	task, err := m.tryInstanceLock(index, bridgeBootLock, "正在启动")
	if err != nil {
		t.Fatal(err)
	}
	defer task.Unlock()

	// There is no qemu in the gap between stopping the old boot and launching the next one.
	boot := &bridgeBoot{m: m, i: index, state: bridgeBootState{Round: newRound(), Restarting: true}}
	boot.publish()
	if _, err := m.Stop(context.Background(), index, StopOptions{}); errs.CodeOf(err) != errs.Busy {
		t.Errorf("stop returned %v during the restart gap, want busy", err)
	}
	ctx := context.WithValue(context.Background(), bridgeBootContextKey{}, boot)
	if res, err := m.Stop(ctx, index, StopOptions{}); err != nil || res.Method != "already_offline" {
		t.Fatalf("internal bridge restart stop: result=%+v err=%v", res, err)
	}
	if _, err := m.Delete(context.Background(), index); errs.CodeOf(err) != errs.Busy {
		t.Fatalf("delete returned %v during the restart gap, want busy", err)
	}
	if _, ok := m.readBridgeBoot(index); !ok {
		t.Fatal("active bridge boot state was lost")
	}

	task.Unlock()
	if _, err := m.Delete(context.Background(), index); err != nil {
		t.Fatalf("delete after the task released its lock: %v", err)
	}
	for _, path := range []string{m.bridgeBootPath(index), m.lockPath(index, bridgeBootLock)} {
		if _, err := os.Stat(path); !os.IsNotExist(err) {
			t.Errorf("stat %s after deletion: got %v, want not exist", path, err)
		}
	}
}
