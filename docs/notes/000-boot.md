# 000 — How the OnePlus 5 starts our kernel

Facts only, in our own words. Sources are listed per fact.

## The bootloader

- The phone's bootloader is Qualcomm **ABL**, a UEFI (edk2) application called LinuxLoader. It is not LK, so lk2nd does not apply.
  - Source: strings in the phone's `abl` partition.
  - Source: Qualcomm's open ABL source, tag `LA.UM.7.2.r2-14100-8x98.0`.
- `fastboot boot <img>` takes an Android boot image, **header version 1**, with 4096-byte pages.
  - Source: the stock `boot` partition, dumped in `../tools/stock-boot-23.J.53.img`.
- ABL ignores the load addresses in the header. It always puts:
  - the kernel at RAM start + 0x80000 = **0x80080000**;
  - the device tree at RAM start + 0x3200000 = **0x83200000**;
  - the ramdisk at RAM start + 0x3400000.
  - RAM starts at 0x80000000: `/proc/iomem` on the phone shows "Kernel code" at 0x80080000.
  - Source: `BootLinux.c` and `QcomModulePkg.dec`.
- Our kernel plus its zeroed data must fit below the device tree, so `image_size` must be under 0x3180000.
- The kernel must be **gzip-compressed** with the device tree glued right after the end of the gzip data.
  - An uncompressed kernel is only accepted with a special `UNCOMPRESSED_IMG` prefix, so we use gzip.
- ABL reads the 64-byte arm64 Image header at the start of the kernel:
  - the magic `ARM\x64` at offset 0x38 tells it the kernel is 64-bit;
  - it jumps to the first byte, so that word must be a branch instruction;
  - we set `text_offset = 0x80000` as newer bootloaders expect.
- ABL picks the attached device tree whose `qcom,msm-id = <0x124 0x20001>` and `qcom,board-id = <8 0 0x41db 0x18>` match the phone.
  - Source: the live device tree on the phone, and the matching tree among the 19 in the stock boot image.
- The device tree must have `/chosen` and `/memory` nodes, with equal `#address-cells` and `#size-cells`. ABL fills them in.
- ABL jumps with `x0` = the device tree address and `x1`–`x3` = 0.
- At that moment:
  - the MMU, data cache and instruction cache are off;
  - interrupts are masked;
  - only CPU 0 runs.
  - Source: `ShutdownServices.c`.

## The screen

- The bootloader leaves the panel on and shows a framebuffer at **0x9D400000**: 1080×1920 pixels, 4 bytes per pixel, **4320 bytes per row**.
  - Format `a8r8g8b8`: a 32-bit word 0xAARRGGBB, so the bytes in memory are B, G, R, A.
  - Source: the live device tree (`splash_region` reg 0x9D400000), mainline Linux `msm8998-oneplus-common.dtsi` (simple-framebuffer), edk2-msm8998.
  - Android's own fb0 uses 4352 bytes per row. That buffer is not this one.
- The panel is a **DSI command-mode panel** (Samsung S6E3FA5). It holds its own copy of the picture.
  - New pixels in memory reach the panel only when the display engine sends a frame.
  - The engine sends frames either by itself in a loop ("autorefresh") or once per write to a control path's START register.
- Display engine registers (base 0x0C901000):
  - ping-pong `AUTOREFRESH_CONFIG` at 0x0C971030 + n × 0x800 (n = 0..3): bit 31 = on, low 16 bits = frame period;
  - control path `START` at 0x0C90201C + n × 0x200: write 1 to send one frame.
  - Source: mainline Linux `dpu_3_0_msm8998.h`, `dpu_hw_pingpong.c`, `dpu_hw_ctl.c`.
  - Linux warns not to write START while autorefresh is on: it overloads the DSI link.
- edk2-msm8998 draws on this phone by writing to the framebuffer only. So the bootloader most likely leaves autorefresh on.
- **Checked on the device (2026-12-12):** ping-pong 0 `AUTOREFRESH_CONFIG` = 0x80000001 (on, one frame per vsync); ping-pong 1–3 = 0. Writes to the framebuffer show up with no kick.
- **Checked on the device:** we run at EL1, and `x0` = 0x83200000.

## Other hardware facts (not used yet)

- Watchdog (APSS WDT) at 0x17817000, enable register at +0x8. **Checked on the device:** the enable register reads 0 when we get control, so the watchdog is off.
- PSCI 1.0 through `smc` is available for CPU power control.
- Debug UART at 0x0C1B0000.
- `ramoops` memory at 0xAC000000, 2 MB. This is memory that survives a reboot (for milestone 6).

## Open risk

- With the MMU off, every data access is treated as device memory: an unaligned access faults.
  - We build with `+strict-align` so the compiler never emits one. Rust now warns that this flag is unstable.
  - Milestone 1 turns the MMU on and removes the need for it.
