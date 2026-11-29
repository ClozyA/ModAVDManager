package kernelsu

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"os"
	"strings"
)

// ReadKernelRelease reads the x86 Linux bzImage boot-protocol kernel_version string
// from kernel-ranchu (header magic "HdrS" at 0x202, version offset uint16 at 0x20E + 0x200).
// Returns the full release string (e.g. "6.1.23-android14-4-00257-g7e35917775b8-ab9964412")
// and the leading X.Y.Z version prefix (e.g. "6.1.23").
func ReadKernelRelease(kernelPath string) (release, versionPrefix string, err error) {
	f, err := os.Open(kernelPath)
	if err != nil {
		return "", "", err
	}
	defer f.Close()

	// Boot header + version string sit within the first 64 KiB of bzImage.
	buf := make([]byte, 64<<10)
	n, rerr := f.Read(buf)
	if n < 0x220 {
		if rerr != nil {
			return "", "", rerr
		}
		return "", "", fmt.Errorf("kernel-ranchu 太小（%d 字节），不是有效的 x86 bzImage", n)
	}
	buf = buf[:n]
	return parseBzImageRelease(buf)
}

func parseBzImageRelease(buf []byte) (release, versionPrefix string, err error) {
	if len(buf) < 0x220 || !bytes.Equal(buf[0x202:0x206], []byte("HdrS")) {
		return "", "", fmt.Errorf("kernel-ranchu 缺少 x86 bzImage 头标识（HdrS）")
	}
	off := int(binary.LittleEndian.Uint16(buf[0x20E:0x210])) + 0x200
	if off < 0x200 || off >= len(buf) {
		return "", "", fmt.Errorf("kernel-ranchu 的版本偏移（%#x）超出文件头范围", off)
	}
	end := bytes.IndexByte(buf[off:], 0)
	if end <= 0 {
		return "", "", fmt.Errorf("kernel-ranchu 的版本字符串未以 NUL 结尾")
	}
	raw := strings.TrimSpace(string(buf[off : off+end]))
	fields := strings.Fields(raw)
	if len(fields) == 0 {
		return "", "", fmt.Errorf("kernel-ranchu 的版本字符串为空")
	}
	release = fields[0]
	versionPrefix, _, _ = strings.Cut(release, "-")
	return release, versionPrefix, nil
}

// ValidateLKM checks that koBytes is an x86_64 relocatable ELF Linux kernel module named "kernelsu"
// whose vermagic matches expectedVersionPrefix (when non-empty, e.g. "6.1.23").
// Returns the extracted vermagic string on success.
func ValidateLKM(koBytes []byte, expectedVersionPrefix string) (string, error) {
	// ELF64 little-endian relocatable object for x86_64 (EM_X86_64 = 62).
	if len(koBytes) < 64 || !bytes.Equal(koBytes[:4], []byte{0x7f, 'E', 'L', 'F'}) {
		return "", fmt.Errorf("不是有效的 ELF 内核模块")
	}
	if koBytes[4] != 2 || koBytes[5] != 1 {
		return "", fmt.Errorf("内核模块不是 64 位小端 ELF")
	}
	eType := binary.LittleEndian.Uint16(koBytes[16:18])
	eMachine := binary.LittleEndian.Uint16(koBytes[18:20])
	if eType != 1 || eMachine != 62 {
		return "", fmt.Errorf("内核模块架构或类型不对（type=%d machine=%d，应为 x86_64 ET_REL）", eType, eMachine)
	}
	if !bytes.Contains(koBytes, []byte("name=kernelsu\x00")) {
		return "", fmt.Errorf("模块 modinfo 里没有 name=kernelsu")
	}
	idx := bytes.Index(koBytes, []byte("vermagic="))
	if idx < 0 {
		return "", fmt.Errorf("模块缺少 vermagic 字段")
	}
	rest := koBytes[idx+len("vermagic="):]
	nul := bytes.IndexByte(rest, 0)
	if nul <= 0 {
		return "", fmt.Errorf("模块 vermagic 字段不完整")
	}
	vermagic := strings.TrimSpace(string(rest[:nul]))
	if expectedVersionPrefix != "" {
		verField := strings.Fields(vermagic)
		if len(verField) == 0 || (verField[0] != expectedVersionPrefix && !strings.HasPrefix(verField[0], expectedVersionPrefix+"-")) {
			return vermagic, fmt.Errorf("内核模块 vermagic 为「%s」，与当前系统镜像内核（%s）不匹配", vermagic, expectedVersionPrefix)
		}
	}
	return vermagic, nil
}
