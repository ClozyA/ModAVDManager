package guest

import (
	"crypto/sha256"
	"encoding/hex"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"modavd/internal/testutil"
)

type ixGuest struct {
	t        *testing.T
	sh, root string
	dir      string
	env      []string
}

func newIXGuest(t *testing.T) *ixGuest {
	t.Helper()
	sh, err := exec.LookPath("sh")
	if err != nil {
		t.Skip("no sh")
	}
	for _, tool := range []string{"sha256sum", "cut"} {
		if _, err := exec.LookPath(tool); err != nil {
			t.Skip("no " + tool)
		}
	}
	base := testutil.TempDir(t)
	if strings.ContainsAny(base, " \t") {
		t.Skip("the temporary directory has a space in its path")
	}
	g := &ixGuest{
		t:    t,
		sh:   sh,
		root: filepath.ToSlash(filepath.Join(base, "root")),
		dir:  filepath.ToSlash(filepath.Join(base, "push")),
	}
	bin := filepath.Join(base, "bin")
	for _, d := range []string{
		g.dir, bin,
		g.root + "/system/priv-app/GooglePackageInstaller",
		g.root + "/system/etc/permissions",
	} {
		if err := os.MkdirAll(filepath.FromSlash(d), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	g.write(g.root+"/system/priv-app/GooglePackageInstaller/GooglePackageInstaller.apk", "stock")
	stub := func(name, body string) {
		if err := os.WriteFile(filepath.Join(bin, name), []byte("#!/bin/sh\n"+body+"\n"), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	stub("pm", `echo "$*" >> "$MODAVD_IX_ROOT/pm.log"
case "$1" in
path) if [ -f "$MODAVD_IX_ROOT/pm.path" ]; then
        cat "$MODAVD_IX_ROOT/pm.path"
      elif [ -f "$MODAVD_IX_ROOT/system/priv-app/InstallerXRevived/InstallerXRevived.apk" ]; then
        echo package:/system/priv-app/InstallerXRevived/InstallerXRevived.apk
      fi ;;
esac`)
	stub("chcon", `shift
f=$(cat "$MODAVD_IX_ROOT/chcon.fail" 2>/dev/null)
if [ -n "$f" ]; then case "$1" in *"$f"*) exit 1 ;; esac; fi
exit 0`)
	stub("rm", `f=$(cat "$MODAVD_IX_ROOT/rm.fail" 2>/dev/null)
if [ -n "$f" ]; then
  for a in "$@"; do
    case "$a" in *"$f"*) exit 1 ;; esac
  done
fi
if [ -x /bin/rm ]; then exec /bin/rm "$@"; else exec /usr/bin/rm "$@"; fi`)
	for _, name := range []string{"remount", "chown", "sync"} {
		stub(name, "exit 0")
	}
	g.env = append(os.Environ(), "MODAVD_IX_ROOT="+g.root, "MODAVD_PS_STUBS="+filepath.ToSlash(bin))
	return g
}

func (g *ixGuest) write(path, content string) string {
	g.t.Helper()
	p := filepath.FromSlash(path)
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		g.t.Fatal(err)
	}
	if err := os.WriteFile(p, []byte(content), 0o644); err != nil {
		g.t.Fatal(err)
	}
	sum := sha256.Sum256([]byte(content))
	return hex.EncodeToString(sum[:])
}

func (g *ixGuest) stage(apk, xml string) (string, string) {
	apkSum := g.write(g.dir+"/InstallerXRevived.apk", apk)
	xmlSum := g.write(g.dir+"/privapp-permissions.xml", xml)
	g.write(g.dir+"/want.txt", apkSum+" "+xmlSum+"\n")
	return apkSum, xmlSum
}

func (g *ixGuest) run(action string) (string, int) {
	g.t.Helper()
	scriptPath, err := LocalFile(filepath.FromSlash(g.dir+"/script"), InstallerX)
	if err != nil {
		g.t.Fatal(err)
	}
	cmd := exec.Command(g.sh, "-c", stubbedSh, "sh", filepath.ToSlash(scriptPath), action, g.dir)
	cmd.Env = g.env
	out, err := cmd.CombinedOutput()
	code := 0
	if err != nil {
		if ee, ok := err.(*exec.ExitError); ok {
			code = ee.ExitCode()
		} else {
			g.t.Fatal(err)
		}
	}
	return string(out), code
}

func TestInstallerXScriptInstallAndIdempotent(t *testing.T) {
	g := newIXGuest(t)
	g.stage("apk-v1", "<permissions/>")

	out, code := g.run("status")
	if code != 0 || !strings.Contains(out, "RESULT absent") {
		t.Fatalf("status before install: code=%d out=%q", code, out)
	}

	out, code = g.run("install")
	if code != 0 || !strings.Contains(out, "RESULT installed") {
		t.Fatalf("install: code=%d out=%q", code, out)
	}
	if _, err := os.Stat(filepath.FromSlash(g.root + "/system/priv-app/GooglePackageInstaller")); !os.IsNotExist(err) {
		t.Fatalf("stock GooglePackageInstaller should be removed, err=%v", err)
	}
	if _, err := os.Stat(filepath.FromSlash(g.root + "/system/priv-app/InstallerXRevived/InstallerXRevived.apk")); err != nil {
		t.Fatalf("installed apk missing: %v", err)
	}
	if _, err := os.Stat(filepath.FromSlash(g.root + "/system/etc/permissions/privapp-permissions-com.rosan.installer.x.revived.xml")); err != nil {
		t.Fatalf("installed xml missing: %v", err)
	}

	out, code = g.run("status")
	if code != 0 || !strings.Contains(out, "RESULT installed") {
		t.Fatalf("status after install: code=%d out=%q", code, out)
	}
	out, code = g.run("install")
	if code != 0 || !strings.Contains(out, "RESULT unchanged") {
		t.Fatalf("second install should be unchanged: code=%d out=%q", code, out)
	}

	// Update APK: status becomes outdated, install replaces cleanly.
	g.stage("apk-v2", "<permissions/>")
	out, code = g.run("status")
	if code != 0 || !strings.Contains(out, "RESULT outdated") {
		t.Fatalf("status after update: code=%d out=%q", code, out)
	}
	out, code = g.run("install")
	if code != 0 || !strings.Contains(out, "RESULT installed") {
		t.Fatalf("upgrade install: code=%d out=%q", code, out)
	}
	got, err := os.ReadFile(filepath.FromSlash(g.root + "/system/priv-app/InstallerXRevived/InstallerXRevived.apk"))
	if err != nil || string(got) != "apk-v2" {
		t.Fatalf("upgraded apk content=%q err=%v", string(got), err)
	}

	// Postboot grants notification permission once without hiding the launcher icon.
	out, code = g.run("postboot")
	if code != 0 || !strings.Contains(out, "RESULT ok") {
		t.Fatalf("postboot: code=%d out=%q", code, out)
	}
	pmLog, err := os.ReadFile(filepath.FromSlash(g.root + "/pm.log"))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Count(string(pmLog), "grant com.rosan.installer.x.revived android.permission.POST_NOTIFICATIONS") != 1 {
		t.Fatalf("pm.log should have 1 notification grant: %s", pmLog)
	}
	if strings.Contains(string(pmLog), "LauncherAlias") {
		t.Fatalf("postboot should not disable LauncherAlias: %s", pmLog)
	}
	if _, err := os.Stat(filepath.FromSlash(g.root + "/data/local/tmp/modavd-installerx.notified")); err != nil {
		t.Fatalf("postboot marker missing: %v", err)
	}

	// Second postboot sees the marker and does not re-grant (respecting user revocation).
	out, code = g.run("postboot")
	if code != 0 || !strings.Contains(out, "RESULT marked") {
		t.Fatalf("second postboot should be marked: code=%d out=%q", code, out)
	}
	pmLog, err = os.ReadFile(filepath.FromSlash(g.root + "/pm.log"))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Count(string(pmLog), "grant com.rosan.installer.x.revived android.permission.POST_NOTIFICATIONS") != 1 {
		t.Fatalf("second postboot must not re-grant: %s", pmLog)
	}
}

func TestInstallerXScriptPostBootIgnoresUserInstalledCopy(t *testing.T) {
	g := newIXGuest(t)
	g.write(g.root+"/pm.path", "package:/data/app/~~abc/com.rosan.installer.x.revived/base.apk\n")

	out, code := g.run("postboot")
	if code != 0 || !strings.Contains(out, "RESULT absent") {
		t.Fatalf("user-installed copy must be ignored: code=%d out=%q", code, out)
	}
	pmLog, _ := os.ReadFile(filepath.FromSlash(g.root + "/pm.log"))
	if strings.Contains(string(pmLog), "grant ") {
		t.Fatalf("must not grant permission to user-installed /data/app copy: %s", pmLog)
	}
	if _, err := os.Stat(filepath.FromSlash(g.root + "/data/local/tmp/modavd-installerx.notified")); !os.IsNotExist(err) {
		t.Fatalf("marker should not be created for user-installed copy, err=%v", err)
	}
}

func TestInstallerXScriptRollsBackWhenStockRemovalFails(t *testing.T) {
	g := newIXGuest(t)
	g.stage("apk-v1", "<permissions/>")
	g.write(g.root+"/rm.fail", "GooglePackageInstaller")

	out, code := g.run("install")
	if code == 0 || !strings.Contains(out, "RESULT failed") {
		t.Fatalf("expected failure when removing stock installer fails: code=%d out=%q", code, out)
	}
	if _, err := os.Stat(filepath.FromSlash(g.root + "/system/priv-app/GooglePackageInstaller/GooglePackageInstaller.apk")); err != nil {
		t.Fatalf("stock installer must remain intact: %v", err)
	}
	if _, err := os.Stat(filepath.FromSlash(g.root + "/system/priv-app/InstallerXRevived")); !os.IsNotExist(err) {
		t.Fatalf("InstallerXRevived must be rolled back when stock removal fails, err=%v", err)
	}
	if _, err := os.Stat(filepath.FromSlash(g.root + "/system/etc/permissions/privapp-permissions-com.rosan.installer.x.revived.xml")); !os.IsNotExist(err) {
		t.Fatalf("privapp xml must be rolled back when stock removal fails, err=%v", err)
	}
}

func TestInstallerXScriptKeepsStockOnFailure(t *testing.T) {
	g := newIXGuest(t)
	g.stage("apk-v1", "<permissions/>")
	g.write(g.root+"/chcon.fail", "privapp-permissions")

	out, code := g.run("install")
	if code == 0 || !strings.Contains(out, "RESULT failed") {
		t.Fatalf("expected failure when chcon fails: code=%d out=%q", code, out)
	}
	if _, err := os.Stat(filepath.FromSlash(g.root + "/system/priv-app/GooglePackageInstaller/GooglePackageInstaller.apk")); err != nil {
		t.Fatalf("stock installer must remain intact on failure: %v", err)
	}
}

func TestInstallerXScriptRejectsBadStagedFile(t *testing.T) {
	g := newIXGuest(t)
	g.stage("apk-v1", "<permissions/>")
	g.write(g.dir+"/InstallerXRevived.apk", "tampered")

	out, code := g.run("install")
	if code == 0 || !strings.Contains(out, "RESULT bad-file") {
		t.Fatalf("expected bad-file: code=%d out=%q", code, out)
	}
}
