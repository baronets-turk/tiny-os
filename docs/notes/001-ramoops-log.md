# 001 — A log that survives a restart

Facts only, in our own words. Sources are listed per fact.

## Observed on the phone

- Android keeps 2 MB of RAM at **0xAC000000** for crash logs ("ramoops").
  - Source: the device tree (`ramoops_mem@ac000000`); dmesg says `ramoops: attached 0x200000@0xac000000, ecc: 0/0`.
- The zone sizes, from `/sys/module/ramoops/parameters`:
  - console 0x40000, ftrace 0x1000, pmsg 0x40000;
  - device_info 0x1000 (a OnePlus addition);
  - record 0x1000;
  - ecc 0 (no error correction, so the format is plain).
- Before our first test, `/sys/fs/pstore/console-ramoops-0` already held the console of the Android that ran before `adb reboot bootloader`.
  - That text came through the bootloader, our chapter-0 OS, and a long-press power reset.
  - So this RAM survives those restarts.

## The layout (OnePlus kernel 4.4, `fs/pstore/ram.c`, branch `oneplus/QC8998_P_9.0`)

- The zones follow each other from the start of the area:
  1. crash-dump records: everything that is left, = 0x200000 − 0x40000 − 0x1000 − 0x40000 − 0x1000 = 0x17E000 (382 records of 4 KB);
  2. console;
  3. ftrace;
  4. pmsg;
  5. device_info.
- So the console zone is at **0xAC17E000**, 0x40000 bytes.

## The console zone format (`fs/pstore/ram_core.c`, `include/linux/pstore_ram.h`)

- Header, 12 bytes:
  - `sig` u32 = 0x43474244 ("DBGC"), XOR-ed with the zone's own number, which is 0 for the console;
  - `start` u32 = where the next byte goes;
  - `size` u32 = how many bytes hold text.
- Then the text ring. It is `zone length − 12` bytes long.
- At boot Linux checks the header:
  - `sig` must match, `size` must not exceed the ring, and `start` must not exceed `size`. Then Linux copies the old text, `ring[start..size]` followed by `ring[0..start]`, and shows it as `console-ramoops-0`.
  - Otherwise it wipes the zone.

## Asking the firmware to restart: PSCI

- The device tree says `psci` with `compatible = "arm,psci-1.0"` and `method = "smc"`.
- `SYSTEM_RESET` is function 0x84000009, called with `smc #0` and the function number in `x0`.
  - Source: Arm PSCI specification DEN0022.
- `PSCI_VERSION` (0x84000000) returns 0x00010000 on the phone, which means 1.0.

## Checked on the phone (2026-12-12, `cargo xtask run`)

- Our log came back through `console-ramoops-0` after `SYSTEM_RESET`. The whole loop runs with nobody touching the phone.
- The CPU counter frequency is 19,200,000 Hz (19.2 MHz).
- `core::fmt` formatting works with the MMU off. Every access stays aligned, because we build with `+strict-align`.
