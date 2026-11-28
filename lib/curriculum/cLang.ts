import { CurriculumChapter } from './types';

export const C_CURRICULUM: CurriculumChapter[] = [
  {
    id: 'c_memory_bits',
    number: 1,
    name: 'C Compilation, Fixed-Width Types & Bitwise Registers',
    summary: '4-stage GCC build pipeline, stdint.h portable widths, two’s complement, and hardware bit-masking idioms.',
    topics: [
      {
        id: 'c_memory_bits_t1',
        name: 'The 4-Stage C Build Pipeline & Header Guards',
        desc: 'How Preprocessing, Compilation, Assembly, and Linking transform .c files into a runnable ELF binary.',
        theory: `### From Source Text to Executable ELF Binary
Running \`gcc main.c driver.c -o app\` triggers four distinct stages under the hood:
1. **Preprocessor (\`cpp\`)**: Expands \`#include\`, substitutes \`#define\` macros, evaluates \`#ifdef\`, and strips comments. (\`gcc -E\`)
2. **Compiler (\`cc1\`)**: Parses C syntax, checks types, optimizes, and emits target assembly (\`.s\`). (\`gcc -S\`)
3. **Assembler (\`as\`)**: Translates assembly mnemonics into relocatable machine-code object files (\`.o\`). (\`gcc -c\`)
4. **Linker (\`ld\`)**: Resolves cross-file symbols, merges \`.text\`/\`.data\`/\`.bss\` sections using a linker script, and produces the final executable.

#### Why Every \`.h\` File Needs \`#ifndef\` Header Guards
If \`a.h\` and \`b.h\` both \`#include "types.h"\`, the preprocessor pastes \`types.h\` twice—causing **"redefinition of struct"** errors! Wrapping every header in \`#ifndef TYPES_H / #define TYPES_H ... #endif\` (or \`#pragma once\`) prevents duplicate inclusion.`,
        code: `#ifndef SENSOR_DRIVER_H
#define SENSOR_DRIVER_H

#include <stdint.h>

// Declarations only in .h (definitions go in .c to avoid multiple-definition linker errors!)
extern uint32_t g_ulSampleCount;
uint16_t ReadCalibratedAdc(uint8_t channel);

#endif /* SENSOR_DRIVER_H */`,
        simulationSpec: [
          {
            title: '1. Preprocessor Expands #include & Macros',
            description: 'cpp checks SENSOR_DRIVER_H guard and expands <stdint.h> typedefs into translation unit.',
            highlightCode: '#ifndef SENSOR_DRIVER_H',
            stateSummary: 'Stage 1: Preprocessed (.i) | Duplicate Inclusion Blocked'
          },
          {
            title: '2. Compiler Emits Target Assembly',
            description: 'cc1 type-checks uint16_t signatures and optimizes loop invariants into ARM/x86 assembly.',
            highlightCode: 'gcc -S -O2 driver.c',
            stateSummary: 'Stage 2: Assembly (.s) | Type Safety Verified'
          },
          {
            title: '3. Assembler Produces Relocatable Object (.o)',
            description: 'as encodes opcodes and marks unresolved external symbol g_ulSampleCount in symbol table.',
            highlightCode: 'extern uint32_t g_ulSampleCount;',
            stateSummary: 'Stage 3: Object (.o) | Unresolved Refs Listed'
          },
          {
            title: '4. Linker Resolves Symbols & Memory Map',
            description: 'ld binds g_ulSampleCount to .bss RAM address and places code in .text Flash.',
            highlightCode: '// .text (Flash) + .data/.bss (SRAM)',
            stateSummary: 'Stage 4: Linked ELF Binary Ready'
          }
        ],
        quiz: [
          {
            question: 'Why should global variable definitions (int counter = 0;) NOT be placed directly inside a .h header file included by multiple .c files?',
            options: [
              'Every .c file including the header would define its own copy, causing a "multiple definition" Linker error.',
              'Header files cannot parse integers.',
              'The preprocessor deletes all `int` keywords.',
              'It slows down CPU clock speed.'
            ],
            correctIndex: 0,
            explanation: 'Put `extern int counter;` in the .h header and define `int counter = 0;` in exactly one .c source file.'
          },
          {
            question: 'Which GCC build stage resolves calls between main.o and driver.o into final memory addresses?',
            options: [
              'The Linker (ld).',
              'The Preprocessor (cpp).',
              'The Assembler (as).',
              'The Runtime Loader.'
            ],
            correctIndex: 0,
            explanation: 'The linker combines all .o object files and libraries, patching cross-file symbol references.'
          },
          {
            question: 'What does an #ifndef MY_HEADER_H header guard prevent?',
            options: [
              'Duplicate struct/typedef definitions when the same header is included multiple times inside one translation unit.',
              'Buffer overflows at runtime.',
              'Memory leaks in malloc().',
              'Stack overflows in recursion.'
            ],
            correctIndex: 0,
            explanation: 'Include guards ensure the preprocessor skips the body on any second inclusion within the same .c file.'
          }
        ]
      },
      {
        id: 'c_memory_bits_t2',
        name: 'Fixed-Width Integers (stdint.h) & Bitwise Register Masks',
        desc: 'Eliminating architecture integer-size bugs and mastering Set, Clear, Toggle, and Read bit operations.',
        theory: `### Portable Bit Sizes & Register Manipulation
In standard C, \`int\` is **16 bits** on Arduino Uno (AVR), **32 bits** on STM32/x86, and \`long\` differs between Windows (32-bit) and Linux (64-bit)! Always include **\`<stdint.h>\`** (\`uint8_t\`, \`int16_t\`, \`uint32_t\`) in embedded and systems code so bit widths are exact across every CPU.

#### The 4 Sacred Embedded Bitwise Idioms
Suppose \`REG\` is a 32-bit hardware peripheral register and we want to modify bit \`N\` without disturbing the other 31 bits:
1. **Set bit N**: \`REG |= (1U << N);\`
2. **Clear bit N**: \`REG &= ~(1U << N);\`
3. **Toggle bit N**: \`REG ^= (1U << N);\`
4. **Test bit N**: \`if (REG & (1U << N)) { ... }\`
5. **Modify Multi-bit Field (e.g., bits 4–5)**: Clear field first, then OR new value: \`REG = (REG & ~(0x3U << 4)) | (val << 4);\``,
        code: `#include <stdio.h>
#include <stdint.h>

#define LED_PIN_BIT     5U
#define MODE_FIELD_POS  8U
#define MODE_FIELD_MASK (0x3U << MODE_FIELD_POS)

int main(void) {
    uint32_t gpio_odr = 0x00000001U; // Bit 0 initially high

    // 1. Set bit 5 without touching bit 0
    gpio_odr |= (1U << LED_PIN_BIT);

    // 2. Write 2-bit field [9:8] = 0b10 cleanly (Clear then OR!)
    gpio_odr = (gpio_odr & ~MODE_FIELD_MASK) | (0x2U << MODE_FIELD_POS);

    // 3. Toggle bit 5
    gpio_odr ^= (1U << LED_PIN_BIT);

    printf("Register Value: 0x%08X | Bit 5=%u\\n", gpio_odr, (gpio_odr >> LED_PIN_BIT) & 1U);
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Initial 32-Bit Register State',
            description: 'gpio_odr starts at 0x00000001 (only Bit 0 set). Always use unsigned 1U when shifting!',
            highlightCode: 'uint32_t gpio_odr = 0x00000001U;',
            stateSummary: 'gpio_odr: 0x00000001 | Binary: ...00000001'
          },
          {
            title: '2. Atomic Read-Modify-Write Set Bit 5',
            description: 'OR with (1U << 5) = 0x20 sets bit 5 while preserving bit 0 intact.',
            highlightCode: 'gpio_odr |= (1U << 5U);',
            stateSummary: 'gpio_odr: 0x00000021 | Bits High: [0, 5]'
          },
          {
            title: '3. Safe Clear-Then-OR Multi-Bit Field',
            description: 'Mask ~(0x3U << 8) zeros bits [9:8] before ORing 0b10 into bits [9:8].',
            highlightCode: '(gpio_odr & ~MODE_FIELD_MASK) | (0x2U << 8)',
            stateSummary: 'gpio_odr: 0x00000221 | Field [9:8] = 0b10'
          },
          {
            title: '4. Toggle Bit 5 with XOR',
            description: 'XOR flips bit 5 from 1 back to 0 without affecting bit 0 or field [9:8].',
            highlightCode: 'gpio_odr ^= (1U << 5U);',
            stateSummary: 'gpio_odr: 0x00000201 | Bit 5 = 0'
          }
        ],
        quiz: [
          {
            question: 'Why should you always write `(1U << 31)` with an unsigned `U` suffix instead of `(1 << 31)` in C?',
            options: [
              'Shifting a signed 32-bit `1` into the sign bit (bit 31) is Undefined Behavior in C, whereas unsigned `1U` is well-defined.',
              'Signed shifts run 10x slower.',
              '1U doubles the bit width to 64 bits.',
              'Compilers convert `1` into float.'
            ],
            correctIndex: 0,
            explanation: 'Left-shifting into or past the sign bit of a signed integer triggers Undefined Behavior under the C standard; always use unsigned masks (1U).'
          },
          {
            question: 'Which expression safely clears ONLY bit 4 of register `REG` without altering any other bits?',
            options: [
              'REG &= ~(1U << 4);',
              'REG |= ~(1U << 4);',
              'REG &= (1U << 4);',
              'REG = ~(1U << 4);'
            ],
            correctIndex: 0,
            explanation: '~(1U << 4) creates a mask with 0 at bit 4 and 1 everywhere else; ANDing preserves all other bits and clears bit 4.'
          },
          {
            question: 'Why do embedded C engineers prefer `uint16_t` from <stdint.h> over `int` when mapping hardware registers?',
            options: [
              'uint16_t guarantees an exact 16-bit unsigned width on every CPU, whereas `int` varies (16-bit on AVR vs. 32-bit on ARM).',
              'uint16_t automatically enables DMA.',
              'int cannot hold numbers larger than 100.',
              'uint16_t is stored in EEPROM.'
            ],
            correctIndex: 0,
            explanation: '<stdint.h> fixed-width types ensure identical memory layouts and overflow boundaries across 8-bit, 16-bit, 32-bit, and 64-bit targets.'
          }
        ]
      },
      {
        id: 'c_memory_bits_t3',
        name: 'Type Qualifiers: const, volatile & restrict',
        desc: 'Why hardware registers and ISR flags MUST be volatile—and how missing volatile breaks -O2 optimized firmware.',
        theory: `### Why \`-O2\` Optimization Breaks Hardware Polling Without \`volatile\`
When you enable compiler optimization (\`-O2\`), GCC assumes normal RAM variables **never change on their own** unless the current thread writes to them.
Consider waiting on a hardware UART status register or an ISR flag:
\`\`\`c
while (uart_rx_ready == 0) { } // Without volatile, GCC optimizes this into while(1) forever!
\`\`\`
Because the loop body doesn't write \`uart_rx_ready\`, the optimizer reads it **once** into a CPU register and loops infinitely!

#### The Three Qualifiers
1. **\`volatile\`**: Forces the compiler to emit an actual **memory load/store instruction on EVERY access**, never caching the value in a CPU register. Mandatory for **Memory-Mapped Hardware Registers** and **variables shared with ISRs**!
2. **\`const\`**: Read-only contract; lets the linker place lookup tables in **Flash ROM** instead of precious SRAM! (Can combine: \`const volatile uint32_t *\` = read-only hardware status register!)
3. **\`restrict\`** (C99): Promises the compiler two pointer buffers do not overlap in RAM, unlocking SIMD/vectorized loops.`,
        code: `#include <stdint.h>

// Read-only hardware status register: const (cannot write) + volatile (hardware changes it!)
#define UART_SR  (*(const volatile uint32_t *)0x40004400U)
#define RXNE_BIT (1U << 5)

// ISR-modified flag MUST be volatile so main loop re-reads SRAM every check
volatile uint8_t g_ucButtonPressed = 0;

void wait_for_uart_byte(void) {
    // Without volatile, -O2 would cache UART_SR once and hang forever!
    while ((UART_SR & RXNE_BIT) == 0U) {
        // Re-reads 0x40004400 on every single loop iteration
    }
}`,
        simulationSpec: [
          {
            title: '1. Without volatile under -O2 Optimization',
            description: 'Compiler hoists load `LDR r0, [addr]` BEFORE loop; loop checks cached r0 forever -> infinite hang!',
            highlightCode: '// Bad (-O2): LDR r0 once -> cmp r0, #0 -> beq hang',
            stateSummary: 'Bug Risk: Hardware Register Cached in CPU R0!'
          },
          {
            title: '2. Apply volatile Qualifier to Register Pointer',
            description: 'const volatile uint32_t* forbids caching in CPU registers and forbids accidental software writes.',
            highlightCode: '*(const volatile uint32_t *)0x40004400U',
            stateSummary: 'Assembly Emits: LDR r0 inside loop on every pass'
          },
          {
            title: '3. Hardware Sets RXNE Bit Asynchronous to CPU',
            description: 'UART peripheral receives byte and flips Bit 5 at 0x40004400; next LDR reads updated 1 immediately.',
            highlightCode: 'while ((UART_SR & RXNE_BIT) == 0U)',
            stateSummary: '0x40004400 Bit 5: 0 -> 1 | Loop Exits Cleanly'
          },
          {
            title: '4. Note: volatile Is NOT Atomic Synchronization',
            description: 'On multi-core or multi-word updates, volatile prevents compiler caching but still needs critical sections/atomics.',
            highlightCode: '// volatile != mutex/atomic',
            stateSummary: 'Compiler Reordering & Caching Prevented'
          }
        ],
        quiz: [
          {
            question: 'What happens when a global flag updated by an Interrupt Service Routine is NOT marked `volatile` and you compile with `-O2`?',
            options: [
              'The compiler may cache the flag in a CPU register inside a polling loop and never notice when the ISR changes it in SRAM.',
              'The variable becomes 64 bits wide.',
              'The interrupt refuses to fire.',
              'The linker moves the flag into Flash ROM.'
            ],
            correctIndex: 0,
            explanation: 'Without volatile, the compiler assumes single-threaded control flow and optimizes away repeated memory reads.'
          },
          {
            question: 'What does `const volatile uint32_t *reg` signify in an embedded driver?',
            options: [
              'Software cannot write to the address (const), yet hardware can change its value externally at any time (volatile).',
              'A contradiction that fails to compile.',
              'A pointer stored in EEPROM.',
              'A variable that can never change in hardware or software.'
            ],
            correctIndex: 0,
            explanation: 'Status registers like UART->SR or ADC->DR are read-only to software (const) while continuously updated by silicon (volatile).'
          },
          {
            question: 'Does marking a 64-bit counter `volatile` on a 32-bit microcontroller prevent value tearing between an ISR and main()?',
            options: [
              'No; volatile only forces memory accesses, whereas a 64-bit read still takes two non-atomic 32-bit loads without a critical section.',
              'Yes, volatile makes all variables atomic.',
              'Yes, volatile disables interrupts automatically.',
              'Only on Fridays.'
            ],
            correctIndex: 0,
            explanation: 'volatile controls compiler register caching, not CPU bus atomicity across multi-instruction accesses.'
          }
        ]
      }
    ]
  },
  {
    id: 'c_pointers_heap',
    number: 2,
    name: 'Pointers, Heap Allocation & Memory Safety',
    summary: 'Pointer arithmetic stride scaling, malloc/calloc/free leaks, safe snprintf() strings, and function pointers.',
    topics: [
      {
        id: 'c_pointers_heap_t1',
        name: 'Pointers, Array Decay & Stride Arithmetic',
        desc: 'Why ptr + 1 advances by sizeof(*ptr) bytes, array-to-pointer decay in functions, and void* generic buffers.',
        theory: `### Mastering C Pointer Arithmetic
A pointer stores a **physical/virtual RAM address**. When you add \`1\` to a pointer (\`p + 1\`), C does **NOT** add 1 byte (unless \`p\` is \`uint8_t*\` or \`char*\`)—it advances by **\`sizeof(*p)\` bytes**!
* If \`uint32_t *p = (uint32_t *)0x20000000\`, then \`p + 1\` equals \`0x20000004\`!
* \`arr[i]\` is syntactic sugar defined by the C standard as **\`*(arr + i)\`**!

#### Array Decay Trap
When you pass \`int buf[100]\` to \`void process(int buf[])\`, \`buf\` **decays into a plain \`int*\` pointer**! Calling \`sizeof(buf)\` inside \`process()\` returns **4 or 8 bytes** (pointer size), NOT \`400\`! Always pass \`size_t len\` explicitly alongside array pointers.`,
        code: `#include <stdio.h>
#include <stdint.h>

void print_u32_buffer(const uint32_t *ptr, size_t count) {
    // sizeof(ptr) here is 8 bytes (pointer size), NOT array length!
    for (size_t i = 0; i < count; i++) {
        // ptr + i automatically strides by i * sizeof(uint32_t) (i * 4 bytes)
        printf("[%zu] Addr=%p Val=0x%X\\n", i, (const void *)(ptr + i), *(ptr + i));
    }
}

int main(void) {
    uint32_t samples[3] = { 0xAAAA, 0xBBBB, 0xCCCC };
    print_u32_buffer(samples, sizeof(samples) / sizeof(samples[0]));
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Array Contiguous Stack Layout',
            description: 'samples[3] occupies 12 contiguous bytes: [0x...00: 0xAAAA], [0x...04: 0xBBBB], [0x...08: 0xCCCC].',
            highlightCode: 'uint32_t samples[3] = { 0xAAAA, 0xBBBB, 0xCCCC };',
            stateSummary: 'Base Addr: 0x1000 | Total Size: 12 Bytes'
          },
          {
            title: '2. Array Decays to Pointer + Explicit Length',
            description: 'sizeof(samples)/sizeof(samples[0]) computes count=3 at call site before array decays to const uint32_t*.',
            highlightCode: 'print_u32_buffer(samples, 3);',
            stateSummary: 'ptr = 0x1000 | count = 3'
          },
          {
            title: '3. Pointer Stride Scales by sizeof(uint32_t)',
            description: 'ptr + 1 evaluates to 0x1000 + (1 * 4) = 0x1004; *(ptr + 1) dereferences 0xBBBB.',
            highlightCode: '*(ptr + i)',
            stateSummary: 'i=1 -> Addr 0x1004 | Val: 0xBBBB'
          },
          {
            title: '4. void* Requires Cast Before Arithmetic',
            description: 'Standard C forbids arithmetic directly on void* because void has no size; cast to uint8_t* for byte offsets.',
            highlightCode: '(const void *)(ptr + i)',
            stateSummary: 'Safe Typed Stride Traversal Complete'
          }
        ],
        quiz: [
          {
            question: 'If `uint32_t *p = (uint32_t *)0x20001000`, what address does `p + 3` evaluate to?',
            options: [
              '0x2000100C (advances by 3 × 4 = 12 bytes).',
              '0x20001003.',
              '0x20001006.',
              '0x20001018.'
            ],
            correctIndex: 0,
            explanation: 'Pointer addition scales by sizeof(*p); since uint32_t is 4 bytes, p + 3 adds 12 (0xC) bytes.'
          },
          {
            question: 'What does `sizeof(arr)` return when executed INSIDE a function declared as `void foo(int arr[50])` on a 64-bit machine?',
            options: [
              '8 bytes (the size of an int* pointer), because array parameters decay into pointers.',
              '200 bytes (50 × 4).',
              '50 bytes.',
              '0 bytes.'
            ],
            correctIndex: 0,
            explanation: 'In C, array function parameters always decay to pointers to their first element; always pass array length separately.'
          },
          {
            question: 'Why does standard C forbid dereferencing or doing arithmetic directly on a `void *` pointer without casting?',
            options: [
              'Because the `void` type has no known byte size, so the compiler cannot know how many bytes to read or stride.',
              'Because void* pointers are always NULL.',
              'Because void* lives in Flash memory.',
              'Because void* only works in C++.'
            ],
            correctIndex: 0,
            explanation: 'The compiler needs a concrete pointed-to type size (like uint8_t*) to scale offsets and load bytes.'
          }
        ]
      },
      {
        id: 'c_pointers_heap_t2',
        name: 'Dynamic Heap (malloc, calloc, realloc, free) & Leak Safety',
        desc: 'Managing heap lifetimes safely without memory leaks, NULL dereferences, double-frees, or use-after-free bugs.',
        theory: `### Manual Heap Management Rules in C
Unlike stack variables, memory allocated via \`malloc()\`, \`calloc()\`, or \`realloc()\` lives on the **Heap** until you explicitly call \`free()\`:
* **\`malloc(bytes)\`**: Allocates raw **uninitialized** garbage bytes (fast).
* **\`calloc(count, elem_size)\`**: Allocates \`count * elem_size\` AND **zero-initializes every byte** (plus checks integer overflow on \`count * elem_size\`).
* **\`realloc(ptr, new_bytes)\`**: Can move the block! **Trap**: Writing \`ptr = realloc(ptr, big);\` leaks the original \`ptr\` if \`realloc\` fails and returns \`NULL\`! Always assign to a temporary \`tmp\` pointer first!

#### Golden Safety Checklist
1. Always check \`if (ptr == NULL)\` immediately after allocation.
2. Always \`free(ptr); ptr = NULL;\` to neutralize **dangling pointers** and prevent **double-free** crashes!`,
        code: `#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>

int main(void) {
    // 1. calloc zero-initializes 4 elements safely
    uint32_t *buf = calloc(4, sizeof(uint32_t));
    if (buf == NULL) return 1;

    // 2. Safe realloc pattern using tmp pointer (never overwrite buf directly!)
    uint32_t *tmp = realloc(buf, 8 * sizeof(uint32_t));
    if (tmp == NULL) {
        free(buf); // Clean up original block on OOM failure
        return 1;
    }
    buf = tmp;
    buf[7] = 4095;

    printf("Resized Heap Element [7] = %u\\n", buf[7]);

    // 3. Free and NULL out to prevent use-after-free / double-free!
    free(buf);
    buf = NULL;
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Zero-Initialized Heap Allocation (calloc)',
            description: 'calloc(4, 4) reserves 16 contiguous bytes on the heap and zeroes all 4 uint32_t slots.',
            highlightCode: 'uint32_t *buf = calloc(4, sizeof(uint32_t));',
            stateSummary: 'Heap Block: 16 B @ 0x600010 | Values: [0, 0, 0, 0]'
          },
          {
            title: '2. Safe Realloc via Temporary Pointer',
            description: 'realloc(buf, 32) allocates 32-byte block, copies old 16 bytes, frees old block, and returns tmp.',
            highlightCode: 'uint32_t *tmp = realloc(buf, 8 * sizeof(uint32_t));',
            stateSummary: 'Heap Block: 32 B @ 0x600040 | Old Data Preserved'
          },
          {
            title: '3. OOM Guard Preserves Cleanup Path',
            description: 'If realloc ever returned NULL, buf would still hold the original valid address so free(buf) prevents a leak.',
            highlightCode: 'if (tmp == NULL) { free(buf); return 1; }',
            stateSummary: 'OOM Leak Prevention: Verified'
          },
          {
            title: '4. Free & Neutralize Dangling Pointer',
            description: 'free(buf) returns 32 bytes to heap allocator; buf = NULL prevents accidental double-free or use-after-free.',
            highlightCode: 'free(buf); buf = NULL;',
            stateSummary: 'Heap Freed: 32 B | buf: NULL (Safe)'
          }
        ],
        quiz: [
          {
            question: 'Why is `ptr = realloc(ptr, new_size);` considered an anti-pattern in C?',
            options: [
              'If realloc fails and returns NULL, overwriting `ptr` loses the only pointer to the original allocation, causing a memory leak.',
              'realloc always returns NULL unless assigned to itself.',
              'realloc only works on stack arrays.',
              'realloc frees the memory before copying it.'
            ],
            correctIndex: 0,
            explanation: 'Storing the return value in a temporary pointer ensures you can still free(ptr) if realloc() returns NULL.'
          },
          {
            question: 'What is the key difference between `malloc(10 * sizeof(int))` and `calloc(10, sizeof(int))`?',
            options: [
              'calloc zero-initializes all allocated bytes to 0 and guards multiplication overflow, whereas malloc leaves memory uninitialized.',
              'malloc allocates on the stack while calloc allocates in Flash.',
              'calloc does not require calling free().',
              'malloc is only for strings.'
            ],
            correctIndex: 0,
            explanation: 'calloc guarantees zeroed memory and checks count * size overflow; malloc leaves indeterminate garbage bytes.'
          },
          {
            question: 'Why should you set `ptr = NULL;` immediately after `free(ptr);`?',
            options: [
              'Calling free(NULL) later is a safe no-op, whereas double-freeing a dangling pointer causes heap corruption, and dereferencing NULL fails loudly.',
              'free() does not actually release RAM unless followed by NULL.',
              'C compilers require it to compile.',
              'It doubles available heap space.'
            ],
            correctIndex: 0,
            explanation: 'Nulling freed pointers eliminates double-free vulnerabilities and makes accidental post-free use fail predictably.'
          }
        ]
      },
      {
        id: 'c_pointers_heap_t3',
        name: 'Safe C-Strings (snprintf) & Function Pointer Callbacks',
        desc: 'Eliminating buffer overflows from strcpy/sprintf and building clean state machines with function pointer tables.',
        theory: `### Bounds-Safe Strings & Callback Tables
#### 1. Eliminating Buffer Overflows with \`snprintf()\`
Classic C functions \`gets()\`, \`strcpy()\`, \`strcat()\`, and \`sprintf()\` perform **zero bounds checking**, making them the #1 source of C security vulnerabilities and stack corruption!
* Always use **\`snprintf(buf, sizeof(buf), fmt, ...)\`**—it guarantees null-termination and never writes past \`sizeof(buf)\` bytes.
* Beware \`strncpy()\`! It does **NOT** guarantee a \`\\0\` null-terminator if the source string equals or exceeds \`n\`!

#### 2. Function Pointers & Dispatch Tables
In embedded firmware, an **array of function pointers** replaces giant \`switch(cmd)\` chains with O(1) jump-table dispatch for CLI commands, protocol handlers, and state machines.`,
        code: `#include <stdio.h>
#include <stdint.h>

typedef void (*CmdHandler_t)(int arg);

void cmd_led_on(int pin)  { printf("GPIO %d -> HIGH\\n", pin); }
void cmd_led_off(int pin) { printf("GPIO %d -> LOW\\n", pin); }

int main(void) {
    // O(1) Function Pointer Dispatch Table
    CmdHandler_t handlers[2] = { cmd_led_off, cmd_led_on };
    handlers[1](13); // Calls cmd_led_on(13)

    // Bounds-safe string formatting (never overflows even if input is huge!)
    char logBuf[16];
    snprintf(logBuf, sizeof(logBuf), "Pin=%d Status=%s", 13, "ACTIVE_LONG_TEXT");
    printf("Safe Truncated Log: '%s'\\n", logBuf);
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Initialize Function Pointer Array',
            description: 'handlers[0] stores Flash address of cmd_led_off; handlers[1] stores address of cmd_led_on.',
            highlightCode: 'CmdHandler_t handlers[2] = { cmd_led_off, cmd_led_on };',
            stateSummary: 'Dispatch Table: 2 Entries | Lookup Complexity: O(1)'
          },
          {
            title: '2. Invoke Callback Indirectly via Index',
            description: 'handlers[1](13) jumps directly to cmd_led_on(13) without branching through if/else chains.',
            highlightCode: 'handlers[1](13);',
            stateSummary: 'Dispatched: cmd_led_on(13) -> GPIO 13 HIGH'
          },
          {
            title: '3. Bounded Formatting with snprintf()',
            description: 'snprintf inspects sizeof(logBuf) = 16, writes 15 characters max, and forces logBuf[15] = \'\\0\'.',
            highlightCode: 'snprintf(logBuf, sizeof(logBuf), ...)',
            stateSummary: 'Buffer Overflow: Prevented | Null Terminator: Guaranteed'
          },
          {
            title: '4. Clean Stack Frame Integrity',
            description: 'Return address on stack remains untouched despite oversized input string.',
            highlightCode: 'return 0;',
            stateSummary: 'Stack Canary: Intact | Zero Corruption'
          }
        ],
        quiz: [
          {
            question: 'Why is `snprintf(buf, sizeof(buf), ...)` safer than `sprintf(buf, ...)` and `strncpy(buf, src, sizeof(buf))`?',
            options: [
              'snprintf never writes beyond sizeof(buf) AND always guarantees a trailing \\0 null terminator, unlike sprintf (no limit) or strncpy (may omit \\0).',
              'snprintf allocates extra heap memory automatically.',
              'sprintf cannot print integers.',
              'strncpy runs only in C++.'
            ],
            correctIndex: 0,
            explanation: 'snprintf enforces strict destination capacity and always null-terminates non-zero-sized buffers.'
          },
          {
            question: 'What does `typedef void (*EventCb_t)(uint32_t);` declare in C?',
            options: [
              'A type alias `EventCb_t` for a pointer to a function taking a uint32_t and returning void.',
              'A function returning a void* pointer.',
              'An array of uint32_t integers.',
              'A preprocessor macro.'
            ],
            correctIndex: 0,
            explanation: 'The parentheses around `(*EventCb_t)` bind `*` to the identifier, creating a function pointer type.'
          },
          {
            question: 'Why are function pointer jump tables popular in embedded protocol parsers and finite-state machines?',
            options: [
              'They dispatch handlers in constant O(1) time cleanly without massive nested switch/if-else blocks.',
              'They eliminate the need for Flash memory.',
              'They automatically encrypt UART data.',
              'They disable interrupts during execution.'
            ],
            correctIndex: 0,
            explanation: 'Indexing a validated function pointer table gives clean modularity and deterministic O(1) dispatch.'
          }
        ]
      }
    ]
  },
  {
    id: 'c_structs_unions',
    number: 3,
    name: 'Structs, Alignment Padding & Unions',
    summary: 'CPU alignment & struct padding optimization, union register overlays, and memory-mapped bitfields.',
    topics: [
      {
        id: 'c_structs_unions_t1',
        name: 'Struct Memory Alignment & Byte Padding Optimization',
        desc: 'Why reordering struct fields shrinks RAM usage by 30–50% without changing a single data type.',
        theory: `### Why \`sizeof(struct)\` Is Often Larger Than the Sum of Its Fields
32-bit and 64-bit CPUs read aligned addresses fastest (e.g., a 4-byte \`uint32_t\` expects an address divisible by **4**). To enforce alignment, the C compiler silently inserts **invisible padding bytes**!

#### Example: Bad vs. Good Field Ordering
\`\`\`c
struct Bad  { uint8_t a; uint32_t b; uint8_t c; }; // 1 + [3 pad] + 4 + 1 + [3 pad] = 12 bytes!
struct Good { uint32_t b; uint8_t a; uint8_t c; }; // 4 + 1 + 1 + [2 pad] = 8 bytes! (33% RAM saved!)
\`\`\`
**Rule of Thumb**: Always sort struct members from **largest alignment/size down to smallest** (\`uint64_t\` → \`uint32_t\` → \`uint16_t\` → \`uint8_t\`)! Avoid \`__attribute__((packed))\` unless parsing external wire packets, because unaligned reads are slow or fault on Cortex-M0.`,
        code: `#include <stdio.h>
#include <stdint.h>

typedef struct {
    uint8_t  flag;    // 1 byte + 3 padding bytes!
    uint32_t reading; // 4 bytes
    uint8_t  status;  // 1 byte + 3 trailing padding bytes!
} UnoptimizedNode_t;  // Total: 12 bytes!

typedef struct {
    uint32_t reading; // 4 bytes
    uint8_t  flag;    // 1 byte
    uint8_t  status;  // 1 byte + only 2 trailing padding bytes
} OptimizedNode_t;    // Total: 8 bytes (saves 33% RAM per node!)

int main(void) {
    printf("Unoptimized sizeof: %zu bytes\\n", sizeof(UnoptimizedNode_t));
    printf("Optimized   sizeof: %zu bytes\\n", sizeof(OptimizedNode_t));
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Compiler Aligns UnoptimizedNode_t',
            description: 'flag @ +0 (1B), 3 pad bytes [+1..+3], reading @ +4 (4B), status @ +8 (1B), 3 tail pad bytes = 12B.',
            highlightCode: 'sizeof(UnoptimizedNode_t) == 12',
            stateSummary: 'Useful Data: 6 B | Wasted Padding: 6 B (50% Waste!)'
          },
          {
            title: '2. Reorder Fields Largest-to-Smallest',
            description: 'reading @ +0 (4B), flag @ +4 (1B), status @ +5 (1B), 2 tail pad bytes = 8B.',
            highlightCode: 'sizeof(OptimizedNode_t) == 8',
            stateSummary: 'Useful Data: 6 B | Padding: 2 B | RAM Saved: 33%'
          },
          {
            title: '3. Array Scaling Impact (10,000 Nodes)',
            description: 'Array of 10,000 telemetry records drops from 120 KB to 80 KB simply by reordering two lines.',
            highlightCode: 'OptimizedNode_t records[10000];',
            stateSummary: 'SRAM Saved: 40 KB | CPU Cache Efficiency Improved'
          },
          {
            title: '4. Packed Struct Trade-Off Warning',
            description: '__attribute__((packed)) removes all padding (6B), but risks unaligned bus faults on strict ARM cores.',
            highlightCode: '// Use packed strictly for wire serialization',
            stateSummary: 'Natural Alignment Preserved Safely'
          }
        ],
        quiz: [
          {
            question: 'On a standard 32-bit/64-bit platform, what is `sizeof(struct { uint8_t a; uint32_t b; uint8_t c; })`?',
            options: [
              '12 bytes (3 bytes padding after `a` to align `b` on a 4-byte boundary, plus 3 tail bytes so array stride stays 4-byte aligned).',
              '6 bytes.',
              '8 bytes.',
              '16 bytes.'
            ],
            correctIndex: 0,
            explanation: 'Alignment before b adds 3 bytes, and trailing struct size rounds up to a multiple of the largest member alignment (4), totaling 12 bytes.'
          },
          {
            question: 'How can you minimize compiler struct padding without sacrificing aligned CPU access speed?',
            options: [
              'Order struct fields from largest size/alignment down to smallest (e.g., uint64_t, uint32_t, uint16_t, uint8_t).',
              'Make every field volatile.',
              'Move the struct inside main().',
              'Convert all uint8_t fields into double.'
            ],
            correctIndex: 0,
            explanation: 'Descending size order packs smaller fields tightly together instead of scattering padding holes between 32-bit members.'
          },
          {
            question: 'Why should `__attribute__((packed))` be used cautiously on ARM Cortex-M0 microcontrollers?',
            options: [
              'Cortex-M0 hardware does not support unaligned 32-bit loads/stores and triggers a HardFault if a packed int is dereferenced directly.',
              'Packed structs erase Flash memory.',
              'Packed structs double RAM usage.',
              'Cortex-M0 ignores packed structs completely.'
            ],
            correctIndex: 0,
            explanation: 'Cortex-M0/M0+ faults on unaligned multi-byte access; prefer memcpy() when unpacking wire-format buffers.'
          }
        ]
      },
      {
        id: 'c_structs_unions_t2',
        name: 'Unions, Shared Overlays & Endianness Inspection',
        desc: 'Overlaying raw byte arrays onto structured protocol headers and inspecting little-endian byte layouts.',
        theory: `### Shared Memory Layouts with C \`union\`
Whereas a \`struct\` allocates separate memory for each member side-by-side, a **\`union\`** places **all members at the exact same starting RAM address**! Its total size equals its **largest member**.

#### Practical Engineering Uses
1. **Protocol Frame Overlays**: View a 4-byte CAN/SPI payload simultaneously as a raw \`uint8_t bytes[4]\` array (for byte-by-byte DMA transfer) OR a \`uint32_t word\`!
2. **Tagged Variant Payloads**: Combine a \`struct\` with an \`enum tag\` and a \`union\` so an event queue holds different message types in minimal RAM.
3. **Standard Caveat**: For pure portable C type-punning (e.g., inspecting IEEE-754 float bits), \`memcpy(&u32, &fval, 4)\` avoids strict-aliasing surprises (GCC optimizes \`memcpy\` into a single move instruction!).`,
        code: `#include <stdio.h>
#include <stdint.h>

typedef union {
    uint32_t rawWord;
    uint8_t  bytes[4];
} WordBytes_t;

int main(void) {
    WordBytes_t packet;
    packet.rawWord = 0x11223344U;

    // Inspect CPU endianness directly via shared byte overlay!
    printf("Byte[0] = 0x%02X | Byte[3] = 0x%02X\\n", packet.bytes[0], packet.bytes[3]);
    if (packet.bytes[0] == 0x44U) {
        printf("CPU Architecture: Little-Endian (LSB at lowest address)\\n");
    }
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Allocate 4-Byte Shared Union Storage',
            description: 'rawWord and bytes[4] both start at exact same memory address 0x...00 (sizeof == 4).',
            highlightCode: 'WordBytes_t packet;',
            stateSummary: 'sizeof(WordBytes_t): 4 B | Offset(rawWord) == Offset(bytes) == 0'
          },
          {
            title: '2. Write 32-Bit Value 0x11223344',
            description: 'On Little-Endian x86/ARM, LSB (0x44) writes into lowest address +0; MSB (0x11) into +3.',
            highlightCode: 'packet.rawWord = 0x11223344U;',
            stateSummary: 'RAM [+0..+3]: [0x44, 0x33, 0x22, 0x11]'
          },
          {
            title: '3. Read Byte Overlay Directly',
            description: 'packet.bytes[0] reads 0x44 and packet.bytes[3] reads 0x11 cleanly.',
            highlightCode: 'packet.bytes[0], packet.bytes[3]',
            stateSummary: 'Byte[0]: 0x44 | Byte[3]: 0x11'
          },
          {
            title: '4. Architecture Endianness Verified',
            description: 'Least Significant Byte at lowest address confirms Little-Endian memory layout.',
            highlightCode: 'if (packet.bytes[0] == 0x44U)',
            stateSummary: 'Endianness: Little-Endian (ARM / x86 Standard)'
          }
        ],
        quiz: [
          {
            question: 'What is `sizeof(union { uint8_t buf[12]; uint32_t word; uint16_t half; })`?',
            options: [
              '12 bytes (the size of its largest member, rounded up if needed for alignment).',
              '18 bytes (12 + 4 + 2).',
              '4 bytes.',
              '2 bytes.'
            ],
            correctIndex: 0,
            explanation: 'All union members overlap at offset 0, so a union needs only enough space for its largest member (aligned to max member alignment).'
          },
          {
            question: 'If a Little-Endian ARM Cortex-M writes `0xAABBCCDD` to address `0x20000000`, what byte sits at `0x20000000`?',
            options: [
              '0xDD (Least Significant Byte at the lowest memory address).',
              '0xAA.',
              '0xBB.',
              '0xCC.'
            ],
            correctIndex: 0,
            explanation: 'Little-endian systems store the least significant byte first (at the lowest address).'
          },
          {
            question: 'What is the portable, strict-aliasing-safe C way to reinterpret the raw bits of a `float` into a `uint32_t`?',
            options: [
              'memcpy(&u32, &fval, sizeof(u32))',
              '*(uint32_t *)&fval',
              '(uint32_t)fval',
              'fval << 1'
            ],
            correctIndex: 0,
            explanation: 'Pointer-casting between unrelated types violates strict aliasing; modern compilers optimize fixed-size memcpy() into a direct register move.'
          }
        ]
      },
      {
        id: 'c_structs_unions_t3',
        name: 'Enums, Switch Jump Tables & Hardware Bitfields',
        desc: 'Type-clear finite state machines with enums and mapping hardware control bits cleanly.',
        theory: `### Clean State Machines with \`enum\` & Bitfields
Magic numbers like \`if (state == 3)\` make firmware unreadable and fragile. Combining \`typedef enum\` with \`switch\` gives the compiler enough information to warn you (\`-Wswitch\`) if you forget to handle a state—and lets GCC generate an **O(1) branch jump table**!

#### Bitfields inside Structs (Use & Caution)
C allows sub-byte field widths inside structs:
\`\`\`c
struct StatusBits { uint32_t ready : 1; uint32_t err : 3; uint32_t reserved : 28; };
\`\`\`
* **Great for**: Saving RAM on local packed flags in one MCU build.
* **Caution**: Exact bit order (MSB-first vs. LSB-first) is **implementation-defined** across compilers/architectures, so use explicit bitwise masks (\`1U << N\`) for portable serial/network wire protocols!`,
        code: `#include <stdio.h>
#include <stdint.h>

typedef enum {
    STATE_BOOT = 0,
    STATE_CALIBRATE,
    STATE_ACTIVE,
    STATE_FAULT
} SystemState_t;

void handle_state(SystemState_t st) {
    switch (st) {
        case STATE_BOOT:      printf("Booting peripherals...\\n"); break;
        case STATE_CALIBRATE: printf("Zeroing offsets...\\n"); break;
        case STATE_ACTIVE:    printf("Sampling nominal.\\n"); break;
        case STATE_FAULT:     printf("SAFE SHUTDOWN!\\n"); break;
    }
}

int main(void) {
    handle_state(STATE_ACTIVE);
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Symbolic Enum Constants Assigned at Compile Time',
            description: 'STATE_BOOT=0, STATE_CALIBRATE=1, STATE_ACTIVE=2, STATE_FAULT=3 with zero RAM cost.',
            highlightCode: 'typedef enum { STATE_BOOT = 0, ... } SystemState_t;',
            stateSummary: 'Symbols: Compile-Time Constants | RAM Cost: 0 B'
          },
          {
            title: '2. Compiler Validates Exhaustive Switch Cases',
            description: 'With -Wall/-Wswitch, compiler alerts immediately if any SystemState_t case is missing.',
            highlightCode: 'switch (st)',
            stateSummary: 'Static Analysis: All 4 Enum States Handled'
          },
          {
            title: '3. O(1) Dense Jump Table Generated',
            description: 'Contiguous enum values 0..3 allow GCC to compile switch into a single indexed jump.',
            highlightCode: 'case STATE_ACTIVE:',
            stateSummary: 'Branch Latency: O(1) Constant'
          },
          {
            title: '4. Break Prevents Accidental Fallthrough',
            description: 'Each state executes cleanly and exits switch block.',
            highlightCode: 'printf("Sampling nominal.\\n"); break;',
            stateSummary: 'State Transition Validated'
          }
        ],
        quiz: [
          {
            question: 'Why should portable wire protocols (UART/CAN/Ethernet) prefer explicit bitmasks `(reg >> 4) & 0x3U` over C struct bitfields?',
            options: [
              'C does not standardize whether bitfields are packed LSB-first or MSB-first across different compilers and CPU endianness.',
              'Bitfields are illegal in C99.',
              'Bitfields consume 100 bytes per bit.',
              'Bitmasks cannot read single bits.'
            ],
            correctIndex: 0,
            explanation: 'Bitfield layout order is implementation-defined in the C standard, whereas shifts and masks behave identically everywhere.'
          },
          {
            question: 'What compiler warning benefit do you get by using a `typedef enum` in a `switch (state)` without a `default:` branch during development?',
            options: [
              'With `-Wswitch` (included in `-Wall`), the compiler warns you at compile time whenever you add a new enum state and forget to handle it.',
              'It runs the switch statement in reverse.',
              'It converts enum values into strings automatically.',
              'It disables break statements.'
            ],
            correctIndex: 0,
            explanation: 'Omitted enum cases trigger -Wswitch warnings so missing state handlers are caught at compile time.'
          },
          {
            question: 'If an enum starts with `{ A = 10, B, C }`, what integer value does `C` automatically receive?',
            options: [
              '12 (each subsequent enumerator increments by 1).',
              '2.',
              '0.',
              '10.'
            ],
            correctIndex: 0,
            explanation: 'B becomes 11 and C becomes 12 automatically.'
          }
        ]
      }
    ]
  }
];
