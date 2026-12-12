//! The OnePlus 5 (codename cheeseburger, Qualcomm MSM8998): where things are.
//!
//! Every number here was checked on the phone or in a cited source; see
//! `docs/notes/000-boot.md`.
#![no_std]

use simplefb::Layout;

/// Start of RAM. The bootloader (Qualcomm ABL) loads our kernel at `RAM_BASE + 0x80000`.
pub const RAM_BASE: usize = 0x8000_0000;

/// Where ABL copies our kernel and jumps to.
pub const KERNEL_LOAD_ADDR: usize = RAM_BASE + 0x8_0000;

/// Where ABL puts the device tree; its address arrives in register `x0`.
pub const DTB_ADDR: usize = RAM_BASE + 0x320_0000;

/// The framebuffer ABL leaves on screen: 1080×1920, 4 bytes per pixel, rows 4320 bytes apart.
pub const FRAMEBUFFER: Layout = Layout {
    base: 0x9D40_0000,
    width: 1080,
    height: 1920,
    stride: 1080 * 4,
};

/// Base of the display engine's registers (MDSS at `0x0C90_0000`, DPU block at +0x1000).
pub const DPU_BASE: usize = 0x0C90_1000;

/// Base of the application processors' watchdog (APSS WDT).
pub const WATCHDOG_BASE: usize = 0x1781_7000;

/// The watchdog's enable register: non-zero means it will reset the phone unless petted.
pub const WATCHDOG_EN: usize = WATCHDOG_BASE + 0x8;
