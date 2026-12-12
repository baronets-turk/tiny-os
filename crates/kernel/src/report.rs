//! Screens that tell us what happened, before we have a font: rows of 32 squares,
//! one row per number, lit square = 1 bit, highest bit on the left.

use cheeseburger::{DPU_BASE, FRAMEBUFFER, WATCHDOG_EN};
use gfx::BitStyle;
use hal::display::Rgb;
use hal::mmio::Reg32;
use mdss::{Dpu, PINGPONG_COUNT};
use simplefb::SimpleFramebuffer;

use crate::cpu::halt;

const BOOTED: Rgb = Rgb::new(0x00, 0x38, 0x48);
const EXCEPTION: Rgb = Rgb::new(0x80, 0x00, 0x00);
const PANIC: Rgb = Rgb::new(0x70, 0x00, 0x70);

const LEFT: usize = 80;
const TOP: usize = 400;
const ROW_HEIGHT: usize = 64;

const DISPLAY_CTL: usize = 0;

/// Shows the boot report and stops: we got control and the screen is ours.
///
/// Rows, top to bottom: exception level, device-tree address, the four ping-pong
/// autorefresh registers, the watchdog enable register.
pub fn boot(dtb: usize, el: u64) -> ! {
    let mut screen = Screen::new(BOOTED);
    screen.row(el as u32);
    screen.row(dtb as u32);
    for pp in 0..PINGPONG_COUNT {
        let value = screen.dpu.autorefresh(pp);
        screen.row(value);
    }
    screen.row(unsafe { Reg32::new(WATCHDOG_EN) }.read());
    screen.show();
    halt()
}

/// Shows an exception: vector number, syndrome (ESR), faulting code (ELR), faulting address (FAR).
pub fn exception(vector: u64, esr: u64, elr: u64, far: u64) -> ! {
    let mut screen = Screen::new(EXCEPTION);
    screen.row(vector as u32);
    screen.row(esr as u32);
    screen.row(elr as u32);
    screen.row(far as u32);
    screen.show();
    halt()
}

/// Shows that Rust code panicked.
pub fn panic() -> ! {
    Screen::new(PANIC).show();
    halt()
}

struct Screen {
    fb: SimpleFramebuffer,
    dpu: Dpu,
    background: Rgb,
    rows: usize,
}

impl Screen {
    fn new(background: Rgb) -> Self {
        let mut fb = unsafe { SimpleFramebuffer::new(FRAMEBUFFER) };
        gfx::clear(&mut fb, background);
        let dpu = unsafe { Dpu::new(DPU_BASE) };
        Self {
            fb,
            dpu,
            background,
            rows: 0,
        }
    }

    fn row(&mut self, value: u32) {
        let style = BitStyle {
            cell: 24,
            gap: 4,
            one: Rgb::new(0xE0, 0xE0, 0xE0),
            zero: lighten(self.background),
        };
        let y = TOP + self.rows * ROW_HEIGHT;
        gfx::draw_bits(&mut self.fb, LEFT, y, value, style);
        self.rows += 1;
    }

    fn show(&self) {
        if !self.dpu.any_autorefresh() {
            self.dpu.kickoff(DISPLAY_CTL);
        }
    }
}

const fn lighten(c: Rgb) -> Rgb {
    Rgb::new(
        c.r.saturating_add(0x18),
        c.g.saturating_add(0x18),
        c.b.saturating_add(0x18),
    )
}
