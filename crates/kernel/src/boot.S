.section .text.head, "ax"
.global _head
_head:
    b       primary_entry
    .long   0
    .quad   0x80000
    .quad   _image_size
    .quad   0xa
    .quad   0
    .quad   0
    .quad   0
    .ascii  "ARM\x64"
    .long   0

.section .text.boot, "ax"
primary_entry:
    mov     x19, x0
    msr     daifset, #0xf

    adrp    x1, __bss_start
    add     x1, x1, :lo12:__bss_start
    adrp    x2, __bss_end
    add     x2, x2, :lo12:__bss_end
1:
    cmp     x1, x2
    b.hs    2f
    str     xzr, [x1], #8
    b       1b
2:
    msr     spsel, #1
    adrp    x1, __stack_top
    add     x1, x1, :lo12:__stack_top
    mov     sp, x1

    adrp    x1, exception_vectors
    add     x1, x1, :lo12:exception_vectors
    mrs     x2, CurrentEL
    lsr     x2, x2, #2
    cmp     x2, #2
    b.eq    3f
    msr     vbar_el1, x1
    b       4f
3:
    msr     vbar_el2, x1
4:
    isb

    mov     x0, x19
    mov     x1, x2
    bl      kmain
5:
    wfe
    b       5b

.macro vector kind
    .balign 0x80
    mov     x0, #\kind
    b       exception_common
.endm

.section .text.vectors, "ax"
.balign 0x800
exception_vectors:
    vector 0
    vector 1
    vector 2
    vector 3
    vector 4
    vector 5
    vector 6
    vector 7
    vector 8
    vector 9
    vector 10
    vector 11
    vector 12
    vector 13
    vector 14
    vector 15

exception_common:
    mrs     x4, CurrentEL
    lsr     x4, x4, #2
    cmp     x4, #2
    b.eq    1f
    mrs     x1, esr_el1
    mrs     x2, elr_el1
    mrs     x3, far_el1
    b       2f
1:
    mrs     x1, esr_el2
    mrs     x2, elr_el2
    mrs     x3, far_el2
2:
    bl      kexception
3:
    wfe
    b       3b
