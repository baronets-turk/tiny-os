//! The Qualcomm display engine (MDSS, called DPU in mainline Linux), seen from a
//! command-mode panel.
//!
//! A command-mode panel keeps its own copy of the picture. It changes only when the
//! display engine sends a frame: either by itself in a loop ("autorefresh", set by a
//! ping-pong block's `AUTOREFRESH_CONFIG`) or once per write to a control path's `START`.
//!
//! Register layout from mainline Linux `dpu_3_0_msm8998.h`, `dpu_hw_pingpong.c` and
//! `dpu_hw_ctl.c` (facts, written down in `docs/notes/`).
#![cfg_attr(not(test), no_std)]

use hal::mmio::Reg32;

/// Number of ping-pong blocks (the stage that talks to the panel) on MSM8998.
pub const PINGPONG_COUNT: usize = 4;

/// Number of control paths (CTL) on MSM8998.
pub const CTL_COUNT: usize = 5;

const PINGPONG_OFFSET: usize = 0x7_0000;
const PINGPONG_STRIDE: usize = 0x800;
const PP_AUTOREFRESH_CONFIG: usize = 0x30;
const CTL_OFFSET: usize = 0x1000;
const CTL_STRIDE: usize = 0x200;
const CTL_START: usize = 0x1C;

/// Bit 31 of `PP_AUTOREFRESH_CONFIG`: the engine re-sends frames by itself.
pub const AUTOREFRESH_ENABLE: u32 = 1 << 31;

/// Address of ping-pong block `pp`'s `AUTOREFRESH_CONFIG` register.
pub const fn autorefresh_addr(dpu_base: usize, pp: usize) -> usize {
    dpu_base + PINGPONG_OFFSET + pp * PINGPONG_STRIDE + PP_AUTOREFRESH_CONFIG
}

/// Address of control path `ctl`'s `START` register.
pub const fn ctl_start_addr(dpu_base: usize, ctl: usize) -> usize {
    dpu_base + CTL_OFFSET + ctl * CTL_STRIDE + CTL_START
}

/// The display engine at a fixed base address.
pub struct Dpu {
    base: usize,
}

impl Dpu {
    /// Names the display engine whose registers start at `base`.
    ///
    /// # Safety
    /// `base` must be the DPU of a running display (its clocks on), or register
    /// accesses will fault or hang the bus.
    pub const unsafe fn new(base: usize) -> Self {
        Self { base }
    }

    /// Reads ping-pong block `pp`'s autorefresh setting (bit 31 = on, low 16 bits = frame period).
    pub fn autorefresh(&self, pp: usize) -> u32 {
        assert!(pp < PINGPONG_COUNT);
        unsafe { Reg32::new(autorefresh_addr(self.base, pp)) }.read()
    }

    /// Whether any ping-pong block keeps refreshing the panel by itself.
    pub fn any_autorefresh(&self) -> bool {
        (0..PINGPONG_COUNT).any(|pp| self.autorefresh(pp) & AUTOREFRESH_ENABLE != 0)
    }

    /// Sends one frame from memory to the panel through control path `ctl`.
    ///
    /// Only for when autorefresh is off: Linux warns that a manual start while
    /// autorefresh runs overloads the DSI link.
    pub fn kickoff(&self, ctl: usize) {
        assert!(ctl < CTL_COUNT);
        unsafe { Reg32::new(ctl_start_addr(self.base, ctl)) }.write(1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DPU_BASE: usize = 0x0C90_1000;

    #[test]
    fn pingpong_addresses_match_linux() {
        assert_eq!(autorefresh_addr(DPU_BASE, 0), 0x0C97_1030);
        assert_eq!(autorefresh_addr(DPU_BASE, 1), 0x0C97_1830);
        assert_eq!(autorefresh_addr(DPU_BASE, 3), 0x0C97_2830);
    }

    #[test]
    fn ctl_start_addresses_match_linux() {
        assert_eq!(ctl_start_addr(DPU_BASE, 0), 0x0C90_201C);
        assert_eq!(ctl_start_addr(DPU_BASE, 1), 0x0C90_221C);
    }
}
