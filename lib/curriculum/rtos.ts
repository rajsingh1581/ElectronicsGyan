import { CurriculumChapter } from './types';

export const RTOS_CURRICULUM: CurriculumChapter[] = [
  {
    id: 'rtos_arch',
    number: 1,
    name: 'Real-Time Concepts & RTOS Architecture',
    summary: 'Determinism, hard vs. soft deadlines, superloop limits, SysTick internals, and idle CPU accounting.',
    topics: [
      {
        id: 'rtos_arch_t1',
        name: 'Hard, Firm, and Soft Real-Time Determinism',
        desc: 'Why determinism—not raw clock speed—defines a real-time operating system and deadline classification.',
        theory: `### What Makes a System "Real-Time"?
A common misconception is that a real-time system simply means *fast*. In embedded engineering, **real-time means deterministic**: an operation is guaranteed to complete within a bounded worst-case time window (its **deadline**), regardless of system load.

#### Deadline Classifications
1. **Hard Real-Time**: Missing a single deadline results in catastrophic failure, physical damage, or safety hazards. Examples: automotive airbag deployment (< 15 ms), ABS brake modulation, or industrial servo current loops.
2. **Firm Real-Time**: Infrequent deadline misses do not cause physical catastrophe, but the late result becomes completely worthless and must be discarded. Examples: dropped video frames in a vision inspector or stale telemetry packets.
3. **Soft Real-Time**: Performance degrades gracefully when deadlines slip; late outputs still retain partial utility. Examples: updating a smart thermostat LCD or logging temperature to an SD card.

| Criterion | General-Purpose OS (Linux/Windows) | Hard Real-Time RTOS (FreeRTOS/Zephyr) |
| :--- | :--- | :--- |
| **Optimization Goal** | Maximize average throughput & fairness | Bound Worst-Case Execution Time (WCET) & jitter |
| **Scheduling Policy** | Fair-share CFS / dynamic time boost | Strict preemptive fixed-priority scheduling |
| **Interrupt Latency** | Milliseconds (unbounded under paging) | Sub-microsecond to low microseconds (bounded) |
| **Memory Paging** | Virtual memory with swap / page faults | Flat physical SRAM, deterministic allocation |

#### Measuring Jitter
**Jitter** is the variance between minimum and maximum response times across cycles. A fast loop averaging 50 µs that occasionally spikes to 40 ms due to garbage collection or USB polling fails hard real-time guarantees.`,
        code: `#include "FreeRTOS.h"
#include "task.h"
#include <stdint.h>

// Hard real-time safety monitor: must react within 2 ms of fault pin
#define FAULT_DEADLINE_TICKS  pdMS_TO_TICKS(2)

volatile uint32_t ulLastCycleJitterUs = 0;

void vSafetyActuatorTask(void *pvParameters) {
    TickType_t xWakeTime = xTaskGetTickCount();
    const TickType_t xPeriod = pdMS_TO_TICKS(10); // Deterministic 100 Hz loop

    for (;;) {
        uint32_t ulStartCycles = DWT->CYCCNT;

        // Critical control law calculation (bounded WCET < 120 us)
        float fCorrection = ComputePidCurrentLoop();
        ApplyPwmDutyCycle(fCorrection);

        uint32_t ulElapsedCycles = DWT->CYCCNT - ulStartCycles;
        ulLastCycleJitterUs = ulElapsedCycles / (SystemCoreClock / 1000000U);

        // Guaranteed deterministic release point
        vTaskDelayUntil(&xWakeTime, xPeriod);
    }
}`,
        simulationSpec: [
          {
            title: '1. Latch Periodic Reference Timestamp',
            description: 'xWakeTime captures the initial SysTick count so cumulative drift never shifts future control deadlines.',
            highlightCode: 'TickType_t xWakeTime = xTaskGetTickCount();',
            stateSummary: 'SysTick: 1000 | Deadline Window: 10 ms | Jitter: 0 us'
          },
          {
            title: '2. Sample DWT Hardware Cycle Counter',
            description: 'The ARM Cortex-M Data Watchpoint and Trace (DWT->CYCCNT) starts counting CPU clock ticks for WCET verification.',
            highlightCode: 'uint32_t ulStartCycles = DWT->CYCCNT;',
            stateSummary: 'CYCCNT: 0x0014A200 | Task State: RUNNING (Priority 5)'
          },
          {
            title: '3. Execute Bounded Control Loop',
            description: 'PID current-loop math executes without dynamic allocation or blocking I/O, completing well inside its 2 ms deadline.',
            highlightCode: 'ApplyPwmDutyCycle(fCorrection);',
            stateSummary: 'WCET Measured: 84 us | Deadline Margin: +9.916 ms'
          },
          {
            title: '4. Yield Deterministically Until Next Period',
            description: 'vTaskDelayUntil places the task in the Delayed list until xWakeTime + 10 ticks, freeing CPU for lower-priority tasks.',
            highlightCode: 'vTaskDelayUntil(&xWakeTime, xPeriod);',
            stateSummary: 'Task State: BLOCKED | Next Wake Tick: 1010'
          }
        ],
        quiz: [
          {
            question: 'Which statement accurately defines a "Hard Real-Time" system?',
            options: [
              'A system where missing even a single timing deadline causes total system failure or safety hazard.',
              'A system running at the highest possible CPU clock frequency above 1 GHz.',
              'A system that prioritizes average throughput over worst-case latency.',
              'A system where late data is simply rendered with a brief UI lag.'
            ],
            correctIndex: 0,
            explanation: 'Hard real-time systems are defined by strict worst-case deadline guarantees where a single late response invalidates system safety or correctness.'
          },
          {
            question: 'What is "scheduling jitter" in a periodic control task?',
            options: [
              'The variation in time between expected and actual task start/completion across iterations.',
              'The total RAM consumed by all task stacks combined.',
              'The clock frequency drift of an external ceramic resonator.',
              'The number of software timers registered before vTaskStartScheduler().'
            ],
            correctIndex: 0,
            explanation: 'Jitter measures timing variance across cycles; minimizing jitter is essential for closed-loop control, motor commutation, and audio sampling.'
          },
          {
            question: 'Why does a General-Purpose OS struggle with hard real-time constraints compared to an RTOS?',
            options: [
              'Virtual memory paging, fair-share scheduling, and long non-preemptible kernel paths make WCET unbounded.',
              'General-purpose CPUs cannot execute C code or hardware interrupts.',
              'Linux and Windows lack support for floating-point arithmetic.',
              'An RTOS always runs faster clock speeds than desktop processors.'
            ],
            correctIndex: 0,
            explanation: 'Fair-share schedulers, page faults, and kernel lock contention introduce unpredictable latency spikes that break hard real-time bounds.'
          }
        ]
      },
      {
        id: 'rtos_arch_t2',
        name: 'Superloop vs. RTOS Kernel Architecture',
        desc: 'Architectural trade-offs between bare-metal foreground/background loops and preemptive RTOS kernels.',
        theory: `### From Bare-Metal Superloops to RTOS Kernels
Before adopting an RTOS, embedded firmware typically uses a **Superloop** (also called Foreground/Background architecture): a single \`while(1)\` main loop handles background state machines while hardware Interrupt Service Routines (ISRs) handle urgent foreground events.

#### Where the Superloop Breaks Down
1. **Coupled Timing**: If a TLS handshake or SD card sector write takes 60 ms inside \`while(1)\`, every other polling function in the loop is delayed by 60 ms.
2. **State Machine Explosion**: Breaking long operations into non-blocking finite-state machines (FSMs) across dozens of subsystems quickly produces fragile spaghetti code.
3. **No Priority Isolation**: A critical motor safety check in the superloop cannot preempt a slow display redraw—it must wait for the redraw function to return.

#### How an RTOS Solves It
An RTOS decouples each subsystem into an **independent sequential thread (task)** with its own private stack and priority:
* High-priority safety and communication tasks preempt low-priority UI/logging tasks automatically.
* Blocking calls like \`vTaskDelay()\` or \`xQueueReceive()\` sleep only that task, immediately handing CPU time to other ready work.

| Architecture Factor | Bare-Metal Superloop | Preemptive RTOS (FreeRTOS) |
| :--- | :--- | :--- |
| **RAM Overhead** | Minimal (single shared call stack) | ~4–10 KB SRAM (kernel + per-task stacks) |
| **Code Modularity** | Tightly coupled state machines | Clean sequential tasks per feature |
| **Blocking Tolerance** | A single \`delay()\` stalls entire MCU | Blocking suspends only the calling task |
| **Best Use Case** | Simple 8/16-bit sensors, ultra-low cost | Connected IoT, motor control, multi-bus MCUs |`,
        code: `// COMPARISON: Superloop Coupling vs. Decoupled RTOS Tasks

// --- 1. Superloop anti-pattern: LCD draw stalls UART telemetry ---
void bare_metal_superloop(void) {
    while (1) {
        read_imu_sensor();     // Wants 100 Hz (every 10 ms)
        draw_full_tft_frame(); // Takes 45 ms -> BREAKS IMU 10 ms rate!
        flush_sd_card_log();   // Takes 30 ms -> Worse jitter!
    }
}

// --- 2. RTOS decoupled tasks: Priority 3 IMU preempts Priority 1 LCD ---
void vImuControlTask(void *pvParams) {
    TickType_t xLast = xTaskGetTickCount();
    for (;;) {
        read_imu_sensor();     // Always runs every 10 ms on time
        vTaskDelayUntil(&xLast, pdMS_TO_TICKS(10));
    }
}

void vDisplayUiTask(void *pvParams) {
    for (;;) {
        draw_full_tft_frame(); // Preempted cleanly whenever IMU wakes up
        vTaskDelay(pdMS_TO_TICKS(100));
    }
}`,
        simulationSpec: [
          {
            title: '1. Low-Priority Display Task Running',
            description: 'vDisplayUiTask (Priority 1) is actively transferring SPI pixels to the TFT screen.',
            highlightCode: 'draw_full_tft_frame();',
            stateSummary: 'Active Task: DisplayUI (Prio 1) | IMU Task: BLOCKED (waiting 10 ms)'
          },
          {
            title: '2. 10 ms Periodic Tick Expires',
            description: 'SysTick ISR increments tick count and moves vImuControlTask (Priority 3) from Delayed list to Ready list.',
            highlightCode: 'xTaskIncrementTick() -> Ready[3]',
            stateSummary: 'Preemption Flagged: PendSV Pending | Ready Prio 3 > Running Prio 1'
          },
          {
            title: '3. Immediate Preemption via Context Switch',
            description: 'PendSV saves DisplayUI CPU registers onto DisplayUI stack and restores IMU registers onto the CPU.',
            highlightCode: 'vImuControlTask() -> read_imu_sensor()',
            stateSummary: 'Active Task: ImuControl (Prio 3) | DisplayUI: READY (Preempted mid-draw)'
          },
          {
            title: '4. DisplayUI Resumes Seamlessly',
            description: 'Once IMU sampling finishes and calls vTaskDelayUntil(), DisplayUI resumes right where its PC register left off.',
            highlightCode: 'vTaskDelayUntil(&xLast, pdMS_TO_TICKS(10));',
            stateSummary: 'Active Task: DisplayUI (Prio 1) | Zero lost pixels, zero IMU jitter'
          }
        ],
        quiz: [
          {
            question: 'What is the primary limitation of a bare-metal superloop as firmware complexity grows?',
            options: [
              'Long-running operations in one module delay every other polling routine in the same loop.',
              'Superloops cannot respond to hardware interrupts.',
              'Superloops require at least 1 MB of SRAM to store function pointers.',
              'C compilers refuse to optimize infinite while(1) loops.'
            ],
            correctIndex: 0,
            explanation: 'In a superloop, all background tasks share a single execution context; any blocking or slow routine delays every other task in the loop.'
          },
          {
            question: 'When is a bare-metal superloop STILL preferred over an RTOS?',
            options: [
              'On severely memory-constrained MCUs (e.g. 2 KB RAM) performing one or two simple tasks.',
              'When running concurrent TCP/IP stacks, BLE, and high-speed motor control.',
              'Whenever strict priority preemption between slow and fast tasks is needed.',
              'When multiple engineers need isolated modules with independent stacks.'
            ],
            correctIndex: 0,
            explanation: 'An RTOS requires extra SRAM for TCBs and per-task stacks; tiny single-purpose MCUs benefit from the zero-RAM overhead of a superloop.'
          },
          {
            question: 'How does an RTOS allow a low-priority LCD task to run without breaking a 10 ms sensor loop?',
            options: [
              'The scheduler preempts the LCD task mid-execution whenever the higher-priority sensor task becomes ready.',
              'The RTOS speeds up the SPI bus clock automatically during sensor reads.',
              'The RTOS merges both functions into a single state machine at compile time.',
              'The LCD task is executed inside the Idle hook with interrupts disabled.'
            ],
            correctIndex: 0,
            explanation: 'Preemptive priority scheduling saves the LCD task context and switches immediately to the sensor task when its timer expires.'
          }
        ]
      },
      {
        id: 'rtos_arch_t3',
        name: 'RTOS Kernel Footprint & SysTick Heartbeat',
        desc: 'Understanding configTICK_RATE_HZ, SysTick timer interrupts, PendSV context switches, and kernel RAM/ROM cost.',
        theory: `### Inside the RTOS Kernel Heartbeat
On ARM Cortex-M microcontrollers, an RTOS relies on three core hardware mechanisms to orchestrate multitasking without busy waiting:
1. **SysTick Timer**: A dedicated 24-bit down-counter inside the Cortex-M core that fires a periodic interrupt at \`configTICK_RATE_HZ\` (typically **1000 Hz**, i.e., 1 tick = 1 ms).
2. **SVC (Supervisor Call)**: Used once at startup by \`vPortStartFirstTask()\` to launch the very first task cleanly into Thread Mode.
3. **PendSV (Pendable Service Call)**: Runs at the **lowest interrupt priority** so context switches never delay high-priority hardware ISRs (like UART or Motor ADC).

#### Tuning \`configTICK_RATE_HZ\`
Choosing the tick rate is a classic engineering trade-off between **timing resolution** and **kernel CPU overhead**:
* **1000 Hz (1 ms tick)**: Great resolution for \`vTaskDelay(pdMS_TO_TICKS(5))\`, standard for interactive IoT, costs ~0.5–1.5% CPU at 48–80 MHz.
* **100 Hz (10 ms tick)**: 10× fewer SysTick interrupts, ideal for battery-powered wearables or slower 16 MHz MCUs, but minimum delay granularity becomes 10 ms.
* **Above 2000 Hz**: Generally discouraged—excessive interrupt overhead steals CPU cycles; use a dedicated hardware timer + ISR notification for sub-millisecond timing instead.

| Kernel Resource | Typical Cortex-M Footprint | Notes |
| :--- | :--- | :--- |
| **Flash (ROM)** | ~6 KB to 12 KB | Scales with enabled features (Timers, EventGroups) |
| **Kernel Static RAM** | ~300–500 Bytes | Ready lists, Delayed lists, Idle TCB pointers |
| **Per-Task Overhead** | ~80–120 Bytes TCB + Stack | Minimum stack \`configMINIMAL_STACK_SIZE\` (~128 words) |`,
        code: `// FreeRTOSConfig.h critical architecture & heartbeat settings
#define configCPU_CLOCK_HZ              ( 80000000UL ) // 80 MHz STM32 SystemClock
#define configTICK_RATE_HZ              ( ( TickType_t ) 1000 ) // 1 ms tick period
#define configMAX_PRIORITIES            ( 8 )
#define configMINIMAL_STACK_SIZE        ( ( uint16_t ) 128 ) // 128 * 4 = 512 bytes
#define configTOTAL_HEAP_SIZE           ( ( size_t ) ( 24 * 1024 ) )
#define configUSE_PREEMPTION            1
#define configUSE_TIME_SLICING          1

// Inspecting tick duration safely using portable macro
void vCheckTickTiming(void) {
    // Converts 25 ms into exact system ticks regardless of configTICK_RATE_HZ
    TickType_t xDelayTicks = pdMS_TO_TICKS(25);
    TickType_t xCurrentTick = xTaskGetTickCount();
    vTaskDelay(xDelayTicks);
}`,
        simulationSpec: [
          {
            title: '1. Configure SysTick Reload Register',
            description: 'Kernel programs SYST_RVR = (80,000,000 / 1000) - 1 = 79,999 so an exception triggers every 1.000 ms.',
            highlightCode: '#define configTICK_RATE_HZ 1000',
            stateSummary: 'SYST_RVR: 79999 | Tick Period: 1.000 ms | PendSV Prio: Lowest (15)'
          },
          {
            title: '2. SysTick Exception Fires',
            description: 'Every 1 ms, SysTick_Handler calls xTaskIncrementTick() to advance xTickCount and check delayed tasks.',
            highlightCode: 'xTaskIncrementTick()',
            stateSummary: 'xTickCount: 412 -> 413 | Checking pxDelayedTaskList'
          },
          {
            title: '3. PendSV Deferred Context Switch',
            description: 'If a delayed task wakes with higher priority, SysTick sets PENDSVSET in SCB->ICSR and exits immediately.',
            highlightCode: 'portNVIC_INT_CTRL_REG = portNVIC_PENDSVSET_BIT;',
            stateSummary: 'ICSR.PENDSVSET = 1 | Higher-prio ISRs still unblocked'
          },
          {
            title: '4. PendSV Swaps Contexts',
            description: 'Once all higher-priority ISRs finish, PendSV pushes R4-R11 onto old PSP and pops new task R4-R11.',
            highlightCode: 'PendSV_Handler -> bx lr',
            stateSummary: 'Context Switch: ~1.8 us @ 80 MHz | New Task Active'
          }
        ],
        quiz: [
          {
            question: 'Why does FreeRTOS perform context switches inside PendSV instead of directly inside high-priority hardware ISRs?',
            options: [
              'PendSV runs at the lowest interrupt priority so context switching never delays urgent hardware ISRs.',
              'PendSV is the only interrupt allowed to access SRAM on ARM Cortex-M.',
              'SysTick cannot call C functions on Cortex-M processors.',
              'PendSV runs inside the Idle Task when no other tasks exist.'
            ],
            correctIndex: 0,
            explanation: 'Setting PendSV to the lowest priority guarantees all pending hardware interrupts finish servicing before the OS spends cycles swapping task registers.'
          },
          {
            question: 'What happens if you set configTICK_RATE_HZ to 10,000 Hz on a slow 16 MHz MCU?',
            options: [
              'SysTick fires every 100 µs, wasting significant CPU bandwidth in kernel tick overhead.',
              'All task stacks automatically double in byte size.',
              'pdMS_TO_TICKS() stops compiling.',
              'The CPU clock automatically scales up to 160 MHz.'
            ],
            correctIndex: 0,
            explanation: 'Very high tick rates cause excessive interrupt entry/exit and scheduler list checks, starving application tasks on slower MCUs.'
          },
          {
            question: 'Why should you always use pdMS_TO_TICKS(ms) rather than passing raw integer tick counts to vTaskDelay()?',
            options: [
              'It keeps delays portable in milliseconds even if configTICK_RATE_HZ is changed later.',
              'It disables interrupts during the delay.',
              'It allocates dynamic heap memory for the timer.',
              'Raw integers are rejected by C99 compilers.'
            ],
            correctIndex: 0,
            explanation: 'pdMS_TO_TICKS() automatically scales milliseconds using configTICK_RATE_HZ, preventing timing bugs if the tick frequency changes.'
          }
        ]
      },
      {
        id: 'rtos_arch_t4',
        name: 'Idle Task, Idle Hook & CPU Utilization',
        desc: 'How the priority-0 Idle Task reclaims deleted task memory, enters sleep modes, and measures free CPU headroom.',
        theory: `### Role of the Kernel Idle Task
When \`vTaskStartScheduler()\` is invoked, the RTOS automatically creates a hidden **Idle Task** at the lowest possible priority (\`tskIDLE_PRIORITY = 0\`). The CPU is never allowed to have "nothing" to execute—whenever every application task is Blocked or Suspended, the Idle Task runs.

#### Critical Responsibilities of the Idle Task
1. **Reclaiming Deleted Task Memory**: When a task deletes itself via \`vTaskDelete(NULL)\`, it cannot free its own stack while still executing on that stack! Instead, the **Idle Task frees the TCB and stack** of deleted tasks. If high-priority tasks starve the Idle Task, deleted task memory will leak.
2. **Power Saving (\`vApplicationIdleHook\`)**: Enabling \`configUSE_IDLE_HOOK = 1\` lets you place \`__WFI()\` (Wait For Interrupt) inside \`vApplicationIdleHook()\` so the CPU halts its core clock until the next interrupt.
3. **CPU Load Estimation**: Counting Idle loop iterations over a 1-second calibration window tells you exact remaining CPU headroom.

> **Golden Rule of \`vApplicationIdleHook()\`:**
> The Idle Hook **must NEVER call any blocking API** (such as \`vTaskDelay()\` or \`xQueueReceive()\` with a wait timeout). Blocking the priority-0 Idle Task leaves the scheduler with zero runnable tasks!`,
        code: `#include "FreeRTOS.h"
#include "task.h"

volatile uint32_t ulIdleCycleCount = 0;

// Executed automatically whenever no application task is Ready
// Requires #define configUSE_IDLE_HOOK 1 in FreeRTOSConfig.h
void vApplicationIdleHook(void) {
    // Increment counter to measure unused CPU cycles
    ulIdleCycleCount++;

    // Enter Cortex-M Sleep mode until next SysTick or peripheral IRQ
    // Significantly lowers active mA draw without altering wakeup latency
    __WFI();
}

void vCpuMonitorTask(void *pvParams) {
    for (;;) {
        ulIdleCycleCount = 0;
        vTaskDelay(pdMS_TO_TICKS(1000));
        // Compare ulIdleCycleCount against unloaded baseline to get % CPU load
    }
}`,
        simulationSpec: [
          {
            title: '1. All Application Tasks Enter Blocked State',
            description: 'Sensor, Comms, and UI tasks are all waiting on delays or queues; Ready lists for priorities 1–7 are empty.',
            highlightCode: 'ReadyLists[1..7] == EMPTY',
            stateSummary: 'Highest Ready Priority: 0 (prvIdleTask)'
          },
          {
            title: '2. Kernel Checks Pending Task Deletions',
            description: 'prvIdleTask inspects xTasksWaitingTermination and calls vPortFree() on any deleted task TCB/stack.',
            highlightCode: 'prvCheckTasksWaitingTermination()',
            stateSummary: 'Terminated Tasks Freed: 1 | Heap Reclaimed: 1024 bytes'
          },
          {
            title: '3. vApplicationIdleHook Executes __WFI()',
            description: 'Idle hook increments telemetry counter and executes ARM __WFI(), gating CPU core clock while keeping SysTick alive.',
            highlightCode: '__WFI(); // Wait For Interrupt',
            stateSummary: 'CPU Core: SLEEPING | Power Draw: Dropped by ~65%'
          },
          {
            title: '4. Peripheral IRQ Wakes CPU Instantly',
            description: 'Next SysTick or UART RX interrupt wakes CPU from __WFI() in a few clock cycles and schedules ready tasks.',
            highlightCode: 'SysTick_Handler() -> Wakeup',
            stateSummary: 'CPU Core: ACTIVE | Wakeup Latency: < 12 clock cycles'
          }
        ],
        quiz: [
          {
            question: 'Why must vApplicationIdleHook() NEVER call vTaskDelay() or block on a semaphore?',
            options: [
              'The Idle Task is the fallback runnable thread when all other tasks are blocked; blocking it leaves the scheduler with no runnable task.',
              'vTaskDelay() is only available in C++ builds.',
              'The Idle Task runs inside an interrupt context.',
              'Calling vTaskDelay() resets the microcontroller.'
            ],
            correctIndex: 0,
            explanation: 'There must always be at least one task in the Ready state for the scheduler to run; therefore, the priority-0 Idle Task cannot enter the Blocked state.'
          },
          {
            question: 'What happens if you repeatedly create and delete tasks while a priority-1 task runs an infinite busy loop without blocking?',
            options: [
              'Memory leaks occur because the Idle Task never gets CPU time to free the deleted tasks’ TCBs and stacks.',
              'The Idle Task automatically elevates itself to priority 10.',
              'vTaskDelete() frees the stack while still executing on it.',
              'The compiler detects the busy loop and refuses to link.'
            ],
            correctIndex: 0,
            explanation: 'FreeRTOS defers freeing a self-deleted task’s TCB and stack to the Idle Task; starving the Idle Task prevents that cleanup from running.'
          },
          {
            question: 'What does executing ARM __WFI() inside vApplicationIdleHook() accomplish?',
            options: [
              'Halts the CPU core clock until the next interrupt arrives, saving power without losing responsiveness.',
              'Disables all hardware interrupts permanently.',
              'Erases flash memory pages to reclaim space.',
              'Forces a manual context switch to priority 0.'
            ],
            correctIndex: 0,
            explanation: '__WFI() puts the Cortex-M core into low-power sleep between interrupts, waking immediately on SysTick or any peripheral IRQ.'
          }
        ]
      }
    ]
  },
  {
    id: 'task_mgt',
    number: 2,
    name: 'Task Management & Execution States',
    summary: 'TCB internals, private stack anatomy, dynamic vs. static allocation, lifecycle transitions, and safe deletion.',
    topics: [
      {
        id: 'task_mgt_t1',
        name: 'Task Control Block (TCB) & Private Stack Anatomy',
        desc: 'How the kernel tracks each task in SRAM via its TCB struct and hardware-saved register frame.',
        theory: `### Anatomy of an RTOS Task in RAM
Every RTOS task consists of two distinct regions allocated in SRAM:
1. **Task Control Block (TCB, \`tskTCB\`)**: A kernel metadata struct (~80–120 bytes) containing:
   - \`pxTopOfStack\`: **Always the first field**—points to the last pushed register on this task's private stack.
   - \`xStateListItem\`: Doubly-linked list node linking the task into Ready, Blocked, or Suspended lists.
   - \`uxPriority\` & \`uxBasePriority\`: Current effective priority vs. original priority (for priority inheritance).
   - \`pxStack\` & \`pcTaskName\`: Base address of stack buffer (for overflow checks) and human-readable debug name.
2. **Private Task Stack**: Holds local variables, function return addresses, and **saved CPU context registers** (\`R0-R12, LR, PC, xPSR\`) whenever the task is switched out.

#### Why Stacks Are Specified in Words, Not Bytes!
In FreeRTOS \`xTaskCreate(..., usStackDepth, ...)\`, \`usStackDepth\` is measured in **stack words** (\`StackType_t\`), NOT bytes!
* On a **32-bit ARM Cortex-M**, 1 word = **4 bytes**. Passing \`256\` allocates **1,024 bytes** of stack.
* On an **8-bit AVR (Arduino Uno)**, 1 word = **1 byte**. Passing \`256\` allocates **256 bytes**.`,
        code: `#include "FreeRTOS.h"
#include "task.h"

// Always size stack depth knowing StackType_t width (4 bytes on 32-bit ARM)
#define TELEMETRY_STACK_WORDS   512  // 512 * 4 = 2048 bytes of SRAM

void vTelemetryTask(void *pvParameters) {
    // Local arrays live on THIS task's private stack, NOT global RAM!
    uint8_t ucPacketBuffer[64];

    for (;;) {
        BuildTelemetryPacket(ucPacketBuffer, sizeof(ucPacketBuffer));
        TransmitPacket(ucPacketBuffer);
        vTaskDelay(pdMS_TO_TICKS(250));
    }
}

void start_telemetry(void) {
    xTaskCreate(vTelemetryTask, "Telemetry", TELEMETRY_STACK_WORDS, NULL, 2, NULL);
}`,
        simulationSpec: [
          {
            title: '1. Allocate Stack & TCB Blocks',
            description: 'Kernel allocates 2048 bytes (512 words) for Stack and ~96 bytes for tskTCB from FreeRTOS heap.',
            highlightCode: 'xTaskCreate(..., 512, ...)',
            stateSummary: 'TCB Addr: 0x20001000 | pxStack: 0x20001060 | Stack End: 0x20001860'
          },
          {
            title: '2. Forge Initial Hardware Stack Frame',
            description: 'pxPortInitialiseStack() writes fake exception frame (PC=vTelemetryTask, xPSR=0x01000000 Thumb bit) onto top of stack.',
            highlightCode: 'pxTopOfStack = pxPortInitialiseStack(...)',
            stateSummary: 'pxTopOfStack: 0x20001820 | Initial PC: vTelemetryTask | Thumb Bit: 1'
          },
          {
            title: '3. Local Buffer Placed on Task Stack',
            description: 'When running, ucPacketBuffer[64] decrements PSP by 64 bytes without touching any other task stack.',
            highlightCode: 'uint8_t ucPacketBuffer[64];',
            stateSummary: 'PSP: 0x200017D0 | Stack Usage: 144 / 2048 bytes (7%)'
          },
          {
            title: '4. Context Saved into pxTopOfStack on Preemption',
            description: 'When preempted, R4-R11 are pushed to stack and pxTopOfStack is updated inside TCB for exact resume later.',
            highlightCode: 'pxCurrentTCB->pxTopOfStack = PSP;',
            stateSummary: 'TCB->pxTopOfStack Saved: 0x200017B0 | State: READY'
          }
        ],
        quiz: [
          {
            question: 'On a 32-bit STM32 (ARM Cortex-M4), how many bytes of SRAM does usStackDepth = 256 allocate in xTaskCreate()?',
            options: [
              '1,024 bytes (256 × 4-byte StackType_t words).',
              '256 bytes.',
              '512 bytes.',
              '2,048 bytes.'
            ],
            correctIndex: 0,
            explanation: 'xTaskCreate specifies stack depth in StackType_t words; on 32-bit architectures each word is 4 bytes, so 256 words equals 1,024 bytes.'
          },
          {
            question: 'Why must pxTopOfStack be the very first member of the TCB struct?',
            options: [
              'So assembly context-switch routines (PendSV) can load/save the stack pointer directly at offset 0 of pxCurrentTCB.',
              'Because the C compiler forbids pointers at non-zero struct offsets.',
              'To force the TCB into Flash memory instead of SRAM.',
              'Because the task name string must always follow at offset 4.'
            ],
            correctIndex: 0,
            explanation: 'Assembly port layers dereference pxCurrentTCB directly to read/write pxTopOfStack without hardcoding struct field offsets.'
          },
          {
            question: 'Where are a task’s local variables (non-static) stored while the task is preempted?',
            options: [
              'On that task’s own private stack in SRAM, preserving them independently of other tasks.',
              'Overwritten in global shared CPU registers.',
              'Written to external EEPROM before every context switch.',
              'In the Idle Task’s stack frame.'
            ],
            correctIndex: 0,
            explanation: 'Every task owns a private stack; local automatic variables and saved registers remain intact on that stack while other tasks run.'
          }
        ]
      },
      {
        id: 'task_mgt_t2',
        name: 'Dynamic vs. Static Task Creation',
        desc: 'Comparing xTaskCreate() heap allocation with zero-heap deterministic xTaskCreateStatic() for safety-critical systems.',
        theory: `### Dynamic (\`xTaskCreate\`) vs. Static (\`xTaskCreateStatic\`)
FreeRTOS supports two creation models with dramatically different safety and memory guarantees:

#### 1. Dynamic Creation (\`xTaskCreate\`)
* Allocates both the TCB and stack dynamically from the FreeRTOS heap (\`pvPortMalloc\`).
* **Pros**: Convenient, flexible, frees memory if tasks are temporary.
* **Cons**: Can fail at runtime if heap runs out or fragments; forbidden in strict avionics/medical standards (MISRA-C / DO-178C / IEC 62304).

#### 2. Static Creation (\`xTaskCreateStatic\`)
* Requires \`configSUPPORT_STATIC_ALLOCATION = 1\`. You pass pre-allocated \`StaticTask_t\` (TCB buffer) and \`StackType_t[]\` (stack array) owned at compile time.
* **Pros**: Linker (\`.bss\`/\`.data\`) verifies RAM budget at **compile time**! Zero heap fragmentation, cannot return \`errCOULD_NOT_ALLOCATE_REQUIRED_MEMORY\`.
* **Requirement**: You must also implement \`vApplicationGetIdleTaskMemory()\` so the kernel knows where to place the Idle Task statically.`,
        code: `#include "FreeRTOS.h"
#include "task.h"

// Compile-time static RAM buffers (Linker verifies exact RAM usage!)
static StaticTask_t xMotorTcbBuffer;
static StackType_t  xMotorStack[256];

void vMotorControlTask(void *pvParameters) {
    for (;;) {
        UpdateMotorPwm();
        vTaskDelay(pdMS_TO_TICKS(5));
    }
}

void init_static_tasks(void) {
    // Guaranteed never to fail due to heap fragmentation
    TaskHandle_t xHandle = xTaskCreateStatic(
        vMotorControlTask,
        "MotorCtrl",
        256,
        NULL,
        4,
        xMotorStack,
        &xMotorTcbBuffer
    );
    configASSERT(xHandle != NULL);
}`,
        simulationSpec: [
          {
            title: '1. Linker Reserves .bss Memory at Compile Time',
            description: 'xMotorTcbBuffer and xMotorStack[256] are statically placed in fixed SRAM addresses before main() ever executes.',
            highlightCode: 'static StaticTask_t xMotorTcbBuffer;',
            stateSummary: 'Heap Needed: 0 bytes | Linker Static SRAM: 1120 bytes'
          },
          {
            title: '2. Kernel Validates Non-Null Pointers',
            description: 'xTaskCreateStatic() checks that both puxStackBuffer and pxTaskBuffer are valid non-NULL addresses.',
            highlightCode: 'xTaskCreateStatic(..., xMotorStack, &xMotorTcbBuffer)',
            stateSummary: 'pvPortMalloc Calls: 0 | Fragmentation Risk: None'
          },
          {
            title: '3. Initialize Static TCB & Stack',
            description: 'TCB metadata is populated directly inside xMotorTcbBuffer and task is linked into ReadyList[4].',
            highlightCode: 'prvAddNewTaskToReadyList(pxNewTCB)',
            stateSummary: 'Task Handle: 0x20000400 (xMotorTcbBuffer) | Status: READY'
          },
          {
            title: '4. Deterministic Startup Complete',
            description: 'Even with configSUPPORT_DYNAMIC_ALLOCATION = 0, system boots deterministically with zero runtime allocation.',
            highlightCode: 'configASSERT(xHandle != NULL);',
            stateSummary: 'Safety Compliance: MISRA/DO-178C Ready | Task Active'
          }
        ],
        quiz: [
          {
            question: 'What is the primary advantage of xTaskCreateStatic() over xTaskCreate() in safety-critical firmware?',
            options: [
              'RAM availability for every TCB and stack is guaranteed at compile/link time with zero heap fragmentation risk.',
              'Static tasks run at twice the CPU clock frequency.',
              'Static tasks do not require a Task Control Block.',
              'Static tasks can share one stack across multiple tasks simultaneously.'
            ],
            correctIndex: 0,
            explanation: 'Static allocation binds all task RAM into .bss at link time, preventing runtime out-of-memory failures and satisfying MISRA/safety rules.'
          },
          {
            question: 'When configSUPPORT_STATIC_ALLOCATION is enabled and dynamic allocation is disabled, which callback must the application provide?',
            options: [
              'vApplicationGetIdleTaskMemory() (and vApplicationGetTimerTaskMemory() if timers are enabled).',
              'vApplicationMallocFailedHook().',
              'xPortPendSVHandler().',
              'vTaskStartSchedulerHook().'
            ],
            correctIndex: 0,
            explanation: 'Because the kernel creates the Idle Task internally, the application must supply its static TCB and stack buffers via vApplicationGetIdleTaskMemory().'
          },
          {
            question: 'When is xTaskCreate() (dynamic allocation) preferable?',
            options: [
              'When tasks are spawned and deleted dynamically over time and you want to reuse heap memory across phases.',
              'When the MCU has zero SRAM.',
              'When dynamic heap usage is strictly banned by certification standards.',
              'When you want linker errors if total task RAM exceeds physical SRAM.'
            ],
            correctIndex: 0,
            explanation: 'Dynamic creation allows worker tasks to be created on demand and freed when finished, sharing heap space across non-overlapping workloads.'
          }
        ]
      },
      {
        id: 'task_mgt_t3',
        name: 'Task Lifecycle States (Running, Ready, Blocked, Suspended)',
        desc: 'Exact state machine transitions driving how the kernel schedules, pauses, and resumes tasks.',
        theory: `### The Four Core RTOS Task States
At any instant on a single-core CPU, **only one task** can be in the **Running** state. Every other task exists in one of three non-running states:

1. **Running**: Currently executing on the CPU core (\`pxCurrentTCB\` points here).
2. **Ready**: Able to execute immediately, sitting in the Ready List for its priority, waiting only because a higher- or equal-priority task currently holds the CPU.
3. **Blocked**: Temporarily waiting on either a **temporal event** (\`vTaskDelay\`, timeout) or a **synchronization event** (waiting for a queue item, semaphore, or notification). **Blocked tasks consume 0% CPU.**
4. **Suspended**: Explicitly frozen via \`vTaskSuspend()\`. A suspended task has no timeout and will NEVER run again until another task or ISR explicitly calls \`vTaskResume()\`.

#### State Transition Rules
* **Running → Ready**: Preempted by a higher-priority task or rotated via time-slicing.
* **Running → Blocked**: Task calls a blocking API (\`vTaskDelay\`, \`xQueueReceive(..., wait)\`).
* **Blocked → Ready**: Delay expires in SysTick OR an ISR/task signals the awaited IPC object.
* **Any → Suspended**: \`vTaskSuspend(xHandle)\` called; only \`vTaskResume(xHandle)\` returns it to Ready.`,
        code: `#include "FreeRTOS.h"
#include "task.h"

TaskHandle_t xLoggerHandle = NULL;

void vLoggerTask(void *pvParams) {
    for (;;) {
        WriteLogToFlash();
        // Transitions: Running -> Blocked (for 500 ms) -> Ready
        vTaskDelay(pdMS_TO_TICKS(500));
    }
}

void vPowerManagerTask(void *pvParams) {
    for (;;) {
        if (IsBatteryCritical()) {
            // Force Logger into Suspended state (0 CPU, ignores delays)
            vTaskSuspend(xLoggerHandle);
        } else if (eTaskGetState(xLoggerHandle) == eSuspended) {
            // Wake Logger back to Ready state
            vTaskResume(xLoggerHandle);
        }
        vTaskDelay(pdMS_TO_TICKS(1000));
    }
}`,
        simulationSpec: [
          {
            title: '1. Logger Running, Then Blocking',
            description: 'vLoggerTask writes a flash log and calls vTaskDelay(500 ms), moving from Running to Blocked.',
            highlightCode: 'vTaskDelay(pdMS_TO_TICKS(500));',
            stateSummary: 'Logger: BLOCKED (Wake @ +500 ms) | CPU: 0% used by Logger'
          },
          {
            title: '2. Battery Drops -> Forced Suspension',
            description: 'PowerManager detects critical battery and calls vTaskSuspend(xLoggerHandle), removing Logger from Delayed list into Suspended list.',
            highlightCode: 'vTaskSuspend(xLoggerHandle);',
            stateSummary: 'Logger: SUSPENDED | Will NOT wake even after 500 ms'
          },
          {
            title: '3. Charger Connected -> Explicit Resume',
            description: 'PowerManager sees healthy battery, checks eTaskGetState() == eSuspended, and calls vTaskResume().',
            highlightCode: 'vTaskResume(xLoggerHandle);',
            stateSummary: 'Logger: READY -> Running (if highest priority)'
          },
          {
            title: '4. Preemption Moves Running -> Ready',
            description: 'While Logger runs, an even higher-priority ISR wakes a critical task; Logger is moved to Ready without blocking.',
            highlightCode: 'portYIELD_FROM_ISR(pdTRUE);',
            stateSummary: 'Logger: READY (Queued) | CriticalTask: RUNNING'
          }
        ],
        quiz: [
          {
            question: 'What is the key difference between the Blocked state and the Suspended state?',
            options: [
              'Blocked tasks wait on a timeout or IPC event and wake automatically; Suspended tasks stay frozen indefinitely until vTaskResume() is called.',
              'Blocked tasks still consume 50% CPU in a polling loop.',
              'Suspended tasks have their stacks erased immediately.',
              'Only the Idle Task can enter the Blocked state.'
            ],
            correctIndex: 0,
            explanation: 'Blocked tasks are waiting on a kernel event or timeout, whereas Suspended tasks are explicitly paused and ignore timeouts until resumed.'
          },
          {
            question: 'On a single-core microcontroller, how many tasks can be in the Running state simultaneously?',
            options: [
              'Exactly one task.',
              'One task per priority level.',
              'Up to configMAX_PRIORITIES tasks.',
              'All tasks in the Ready list.'
            ],
            correctIndex: 0,
            explanation: 'A single CPU core can execute only one instruction stream at any instant; all other runnable tasks sit in the Ready state.'
          },
          {
            question: 'How much CPU time does a task in the Blocked state consume while waiting on a 1000 ms vTaskDelay()?',
            options: [
              'Zero CPU time (aside from a tiny list check when its tick expires).',
              '100% CPU time polling the SysTick register.',
              'Equal share with the Idle Task.',
              '10% CPU time per tick.'
            ],
            correctIndex: 0,
            explanation: 'Blocking removes the task from the Ready list completely so the scheduler never dispatches it until the delay or event triggers.'
          }
        ]
      },
      {
        id: 'task_mgt_t4',
        name: 'Task Parameters, Handles & Safe Deletion',
        desc: 'Passing configuration structs via pvParameters, tracking handles, and avoiding dangling pointers on vTaskDelete().',
        theory: `### Passing Parameters & Managing Task Lifetimes
The \`pvParameters\` argument of \`xTaskCreate()\` is a generic \`void*\` pointer passed directly to the task function on startup. This lets you **instantiate multiple tasks from the exact same function** using different hardware configs (e.g. UART1 vs. UART2)!

#### Critical Pitfall with \`pvParameters\`
**NEVER pass the address of a local stack variable** from \`main()\` or a helper function if that variable goes out of scope before the task reads it! Always pass a \`static\`, \`const\`, or heap-allocated pointer.

#### Safe Deletion Rules (\`vTaskDelete\`)
* Passing \`NULL\` (\`vTaskDelete(NULL)\`) deletes the **calling task**; the Idle Task frees its TCB and stack.
* Passing another task's handle (\`vTaskDelete(xHandle)\`) deletes it immediately, freeing its TCB/stack inside \`vTaskDelete()\` itself.
* **Danger**: \`vTaskDelete()\` does **NOT** automatically release mutexes, heap buffers, or file descriptors that the task allocated! Always clean up resources and null out the handle before terminating.`,
        code: `#include "FreeRTOS.h"
#include "task.h"

typedef struct {
    uint8_t ucChannelId;
    uint32_t ulIntervalMs;
} SensorCfg_t;

// MUST be static/global so pointer stays valid after init_sensors() returns!
static const SensorCfg_t xTempCfg = { .ucChannelId = 1, .ulIntervalMs = 500 };
static const SensorCfg_t xPressCfg = { .ucChannelId = 2, .ulIntervalMs = 200 };

void vGenericSensorTask(void *pvParameters) {
    const SensorCfg_t *pCfg = (const SensorCfg_t *)pvParameters;

    for (int i = 0; i < 10; i++) {
        SampleChannel(pCfg->ucChannelId);
        vTaskDelay(pdMS_TO_TICKS(pCfg->ulIntervalMs));
    }

    // One-shot calibration complete: clean up and self-delete safely
    vTaskDelete(NULL);
}

void init_sensors(void) {
    xTaskCreate(vGenericSensorTask, "TempSens", 256, (void *)&xTempCfg, 2, NULL);
    xTaskCreate(vGenericSensorTask, "PresSens", 256, (void *)&xPressCfg, 2, NULL);
}`,
        simulationSpec: [
          {
            title: '1. Bind Persistent Parameter Pointers',
            description: 'xTaskCreate writes &xTempCfg into R0 on TempSens initial stack and &xPressCfg into R0 on PresSens initial stack.',
            highlightCode: 'xTaskCreate(vGenericSensorTask, ..., (void *)&xTempCfg, ...)',
            stateSummary: 'TempSens R0: &xTempCfg (Ch 1, 500 ms) | PresSens R0: &xPressCfg (Ch 2, 200 ms)'
          },
          {
            title: '2. Single Function Runs Dual Independent Contexts',
            description: 'Both tasks execute the same machine code in Flash while reading distinct pCfg pointers from their private stacks.',
            highlightCode: 'SampleChannel(pCfg->ucChannelId);',
            stateSummary: 'Flash Footprint: 1 function | Active Contexts: 2 independent TCBs'
          },
          {
            title: '3. One-Shot Task Calls vTaskDelete(NULL)',
            description: 'After 10 iterations, task queues itself in xTasksWaitingTermination and forces a context switch.',
            highlightCode: 'vTaskDelete(NULL);',
            stateSummary: 'Task State: DELETED | Queued for Idle Task cleanup'
          },
          {
            title: '4. Idle Task Reclaims TCB & Stack',
            description: 'Idle Task frees TCB and 1024-byte stack back to FreeRTOS heap when CPU has no higher-priority work.',
            highlightCode: 'prvDeleteTCB(pxTCB)',
            stateSummary: 'Heap Free Increased: +1120 bytes | Handle: Invalidated'
          }
        ],
        quiz: [
          {
            question: 'Why is passing the address of a local non-static variable inside init() as pvParameters a classic bug?',
            options: [
              'init() may return and reuse that stack memory before the newly created task dereferences pvParameters.',
              'xTaskCreate() only accepts integer values, not pointers.',
              'The RTOS copies the entire struct onto Flash automatically.',
              'pvParameters is wiped to zero when vTaskStartScheduler() starts.'
            ],
            correctIndex: 0,
            explanation: 'If the creating function exits or overwrites its stack frame before the task starts, pvParameters becomes a dangling pointer.'
          },
          {
            question: 'What happens to a mutex or heap buffer allocated inside a task if another task calls vTaskDelete(xTargetHandle)?',
            options: [
              'They are NOT automatically freed or unlocked by the kernel, causing permanent leaks or deadlocks.',
              'FreeRTOS automatically unlocks all mutexes and frees user malloc() buffers.',
              'The compiler refuses to link vTaskDelete() if mutexes exist.',
              'The heap automatically resets to 0.'
            ],
            correctIndex: 0,
            explanation: 'FreeRTOS only frees the task’s TCB and stack; application-level heap allocations and held mutexes must be explicitly cleaned up.'
          },
          {
            question: 'How can two tasks share the exact same task function code while controlling two different LEDs or UARTs?',
            options: [
              'Pass each task a pointer to its own hardware configuration struct via pvParameters.',
              'Duplicate the C function twice with different names.',
              'Store the pin number inside the Idle Task.',
              'Use global variables modified mid-loop.'
            ],
            correctIndex: 0,
            explanation: 'Passing distinct config pointers via pvParameters allows clean code reuse across multiple peripheral instances.'
          }
        ]
      }
    ]
  },
  {
    id: 'scheduler_timing',
    number: 3,
    name: 'Scheduling, Priorities & Timing Delays',
    summary: 'Preemptive context switching, round-robin time slicing, vTaskDelay() vs. polling, and drift-free vTaskDelayUntil().',
    topics: [
      {
        id: 'scheduler_timing_t1',
        name: 'Preemptive Priority Scheduling & Context Switching',
        desc: 'How the kernel enforces fixed-priority preemption and saves/restores CPU state in microseconds.',
        theory: `### Preemptive Fixed-Priority Scheduling
With \`configUSE_PREEMPTION = 1\`, the RTOS guarantees a strict invariant: **at every instant, the CPU executes the highest-priority task in the Ready state**.

#### How Priority Bitmaps Accelerate Dispatch (O(1) Lookup)
Modern RTOS kernels like FreeRTOS (\`configUSE_PORT_OPTIMISED_TASK_SELECTION = 1\`) use a 32-bit **Priority Bitmap** (\`uxTopReadyPriority\`) paired with the ARM \`CLZ\` (*Count Leading Zeros*) hardware instruction:
* Setting a task Ready sets bit \`P\` in \`uxTopReadyPriority\`.
* Finding the highest ready priority takes **1 single CPU instruction** (\`31 - __CLZ(uxTopReadyPriority)\`) — completely **O(1)** regardless of how many tasks exist!

#### Anatomy of a Context Switch (ARM Cortex-M)
1. **Hardware Auto-Stack**: Entering PendSV/SysTick automatically pushes \`R0-R3, R12, LR, PC, xPSR\` (8 registers) onto the active task's Process Stack Pointer (\`PSP\`).
2. **Kernel Save**: \`PendSV_Handler\` pushes remaining \`R4-R11\` (plus \`S16-S31\` if FPU was used) onto \`PSP\`, then stores \`PSP\` into \`pxCurrentTCB->pxTopOfStack\`.
3. **Select Next TCB**: \`vTaskSwitchContext()\` selects the highest-priority ready TCB.
4. **Kernel Restore**: Pops \`R4-R11\` from the new task's \`pxTopOfStack\`, updates \`PSP\`, and executes \`BX LR\` so hardware pops the remaining 8 registers and resumes the new task!`,
        code: `// Demonstrating immediate preemption on priority elevation
TaskHandle_t xWorkerLow = NULL;
TaskHandle_t xEmergencyHigh = NULL;

void vLowWorkerTask(void *pvParams) {
    for (;;) {
        // Long background checksum calculation (Priority 1)
        ComputeFirmwareCrc32();
    }
}

void vEmergencyTask(void *pvParams) {
    for (;;) {
        // Blocked waiting for external fault event (Priority 5)
        ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
        // Immediately preempts vLowWorkerTask mid-CRC!
        TripHardwareSafetyRelay();
    }
}`,
        simulationSpec: [
          {
            title: '1. Hardware Pushes Caller-Saved Registers',
            description: 'Upon exception entry, Cortex-M hardware pushes R0-R3, R12, LR, PC, xPSR onto LowWorker PSP automatically.',
            highlightCode: 'PSP -= 32; // Hardware Exception Stack Frame',
            stateSummary: 'Active Stack: MSP (Handler Mode) | LowWorker PC Saved'
          },
          {
            title: '2. Kernel Pushes R4-R11 & Updates TCB',
            description: 'PendSV executes STMDB to save R4-R11 onto LowWorker stack and stores PSP into LowWorker TCB.',
            highlightCode: 'stmdb r0!, {r4-r11}',
            stateSummary: 'LowWorker TCB->pxTopOfStack Updated | Ready Bit 1 = 1'
          },
          {
            title: '3. O(1) CLZ Selects Priority 5 Task',
            description: 'vTaskSwitchContext() executes __CLZ on uxTopReadyPriority (0x22) -> selects Priority 5 EmergencyTask.',
            highlightCode: 'uxTopPriority = 31 - __CLZ(0x00000022);',
            stateSummary: 'pxCurrentTCB = xEmergencyHigh | Lookup Time: 1 clock cycle'
          },
          {
            title: '4. Restore Registers & Resume EmergencyTask',
            description: 'PendSV pops R4-R11, sets PSP to EmergencyTask stack, and branches to Thread Mode.',
            highlightCode: 'ldmia r0!, {r4-r11}; msr psp, r0; bx lr',
            stateSummary: 'Running: EmergencyTask (Prio 5) | Total Switch: ~1.5 us'
          }
        ],
        quiz: [
          {
            question: 'How does FreeRTOS achieve O(1) constant-time selection of the highest-priority ready task on ARM Cortex-M?',
            options: [
              'By maintaining a priority bitmap and using the single-cycle hardware CLZ (Count Leading Zeros) instruction.',
              'By sorting all TCBs alphabetically on every SysTick.',
              'By scanning all tasks in SRAM linearly every microsecond.',
              'By delegating scheduling to the Idle Task.'
            ],
            correctIndex: 0,
            explanation: 'A bitmask of non-empty priority ready lists combined with the hardware CLZ instruction finds the highest priority in O(1) time.'
          },
          {
            question: 'Which registers must PendSV software explicitly push/pop on ARM Cortex-M (without FPU), since hardware handles R0-R3, R12, LR, PC, xPSR?',
            options: [
              'R4 through R11.',
              'Only R0 and R1.',
              'Only the Program Counter (PC).',
              'None—hardware saves all 16 registers automatically.'
            ],
            correctIndex: 0,
            explanation: 'Cortex-M exception entry stacks caller-saved registers automatically; the RTOS PendSV handler saves/restores callee-saved R4–R11.'
          },
          {
            question: 'If Task A (Priority 1) is running and Task B (Priority 4) becomes Ready, when does Task B start executing under preemptive scheduling?',
            options: [
              'Immediately after the current interrupt exits via PendSV, without waiting for Task A to yield.',
              'Only after Task A calls vTaskDelay().',
              'After Task A finishes its entire while(1) iteration.',
              'At the next system reboot.'
            ],
            correctIndex: 0,
            explanation: 'Preemptive scheduling immediately suspends the lower-priority task (leaving it Ready) and dispatches the higher-priority task.'
          }
        ]
      },
      {
        id: 'scheduler_timing_t2',
        name: 'Time-Slicing & Round-Robin Equal-Priority Tasks',
        desc: 'How configUSE_TIME_SLICING shares CPU ticks fairly among tasks sharing the same priority level.',
        theory: `### Equal-Priority Scheduling & Time Slicing
What happens when **two or more Ready tasks share the exact same priority**?
With both \`configUSE_PREEMPTION = 1\` and \`configUSE_TIME_SLICING = 1\`, the RTOS switches between equal-priority ready tasks on **every SysTick interrupt** (1 time slice = 1 tick period) in **Round-Robin** order.

#### Key Behavioral Rules
1. **No Slicing Across Different Priorities**: A higher-priority Ready task *always* starves lower-priority tasks—time-slicing ONLY rotates tasks at the **same** highest ready priority.
2. **Cooperative Mode (\`configUSE_PREEMPTION = 0\`)**: Tasks are never preempted on ticks; a context switch occurs *only* when the running task blocks or explicitly calls \`taskYIELD()\`.
3. **Disabling Time Slicing (\`configUSE_TIME_SLICING = 0\`)**: Higher-priority tasks still preempt lower ones, but equal-priority tasks run until they block or yield—reducing unnecessary context-switch overhead.`,
        code: `#include "FreeRTOS.h"
#include "task.h"

// Both tasks run at Priority 2 -> Time-sliced every 1 ms tick!
void vDisplayTaskA(void *pvParams) {
    for (;;) {
        ProcessDisplayTile(0);
        // Even without calling delay, SysTick rotates to TaskB after 1 tick
    }
}

void vDisplayTaskB(void *pvParams) {
    for (;;) {
        ProcessDisplayTile(1);
    }
}

void setup_round_robin(void) {
    xTaskCreate(vDisplayTaskA, "TileA", 256, NULL, 2, NULL);
    xTaskCreate(vDisplayTaskB, "TileB", 256, NULL, 2, NULL);
}`,
        simulationSpec: [
          {
            title: '1. Task A Starts Inside ReadyList[2]',
            description: 'ReadyList[2] holds [TileA, TileB]. Scheduler selects list head TileA to run for Tick N.',
            highlightCode: 'pxCurrentTCB = TileA',
            stateSummary: 'Tick: 500 | Running: TileA (Prio 2) | Queued: TileB (Prio 2)'
          },
          {
            title: '2. Tick N+1 Arrives (1 ms Elapsed)',
            description: 'SysTick sees ReadyList[2] has >1 item and configUSE_TIME_SLICING == 1 -> triggers PendSV.',
            highlightCode: 'if (listCURRENT_LIST_LENGTH(&pxReadyTasksLists[2]) > 1) xSwitchRequired = pdTRUE;',
            stateSummary: 'Tick: 501 | Time Slice Expired | PendSV Triggered'
          },
          {
            title: '3. Round-Robin Advances List Pointer',
            description: 'listGET_OWNER_OF_NEXT_ENTRY() rotates ReadyList[2] cursor from TileA to TileB.',
            highlightCode: 'pxCurrentTCB = TileB',
            stateSummary: 'Running: TileB (Prio 2) | Queued: TileA (Prio 2)'
          },
          {
            title: '4. Fair 50/50 Share Continues',
            description: 'On Tick 502, cursor rotates back to TileA, giving each equal-priority task alternating 1 ms slices.',
            highlightCode: 'pxCurrentTCB = TileA',
            stateSummary: 'Tick: 502 | CPU Share: 50% TileA / 50% TileB'
          }
        ],
        quiz: [
          {
            question: 'When does FreeRTOS round-robin time-slicing occur?',
            options: [
              'Only among Ready tasks sharing the exact same highest active priority, on every SysTick.',
              'Between a Priority 1 task and a Priority 5 task so Priority 1 never starves.',
              'Only when the Idle Task calls taskYIELD().',
              'Every 10 seconds regardless of tick rate.'
            ],
            correctIndex: 0,
            explanation: 'Time slicing rotates tasks at the same priority level; lower-priority tasks still never run while any higher-priority task is Ready.'
          },
          {
            question: 'What happens if configUSE_TIME_SLICING is set to 0 while configUSE_PREEMPTION is 1?',
            options: [
              'Higher-priority tasks still preempt lower ones, but equal-priority tasks do not swap on SysTick unless they block or yield.',
              'Preemption stops working completely across all priorities.',
              'The RTOS refuses to start the scheduler.',
              'Every task runs in reverse priority order.'
            ],
            correctIndex: 0,
            explanation: 'Disabling time slicing keeps priority preemption active while avoiding tick-driven swaps between equal-priority tasks.'
          },
          {
            question: 'How does taskYIELD() behave when called by a running task?',
            options: [
              'It requests an immediate context switch to another Ready task of equal or higher priority without blocking.',
              'It places the calling task in the Blocked state for 100 ms.',
              'It deletes the calling task.',
              'It disables SysTick permanently.'
            ],
            correctIndex: 0,
            explanation: 'taskYIELD() triggers PendSV immediately so any other Ready peer at the same priority can run without waiting for the rest of the tick.'
          }
        ]
      },
      {
        id: 'scheduler_timing_t3',
        name: 'vTaskDelay() vs. Busy-Wait Polling',
        desc: 'Why blocking delays liberate the CPU compared to hardware spin-loops, and understanding relative delay drift.',
        theory: `### Blocking Delays vs. Busy-Wait Spin Loops
A bare-metal delay loop (like \`HAL_Delay()\` or \`for(i=0; i<100000; i++)\`) burns 100% CPU cycles checking a timer or counter. Inside a multitasking RTOS, calling a busy-wait loop inside a Priority 3 task **completely starves Priorities 0, 1, and 2** for the entire delay!

#### How \`vTaskDelay(xTicksToDelay)\` Works
1. Calculates wake tick: \`xTimeToWake = xTickCount + xTicksToDelay\`.
2. Removes the calling task from the **Ready List**.
3. Inserts it into the **Delayed List** sorted by \`xTimeToWake\`.
4. Immediately triggers a context switch so lower-priority tasks (or Idle sleep) run right away.

#### The Relative Drift Problem of \`vTaskDelay()\`
\`vTaskDelay(100)\` sleeps for 100 ticks **after** your task finishes its work. If your sensor read took 12 ms and you were preempted for 5 ms, the actual loop period becomes \`100 + 12 + 5 = 117 ms\`! For strict fixed-frequency loops, you need \`vTaskDelayUntil()\`.`,
        code: `// BAD: Busy-wait spin loop starves all lower-priority tasks!
void vBadPollingTask(void *pvParams) {
    for (;;) {
        ToggleLed();
        // Burns 100% CPU for 500 ms! Lower priorities get ZERO runtime!
        for (volatile uint32_t i = 0; i < 4000000; i++) {}
    }
}

// GOOD: vTaskDelay() blocks the task -> 0% CPU used during wait
void vGoodBlinkTask(void *pvParams) {
    for (;;) {
        ToggleLed();
        // Moves task to Delayed list for ~500 ms; CPU runs other tasks
        vTaskDelay(pdMS_TO_TICKS(500));
    }
}`,
        simulationSpec: [
          {
            title: '1. Task Calls vTaskDelay(pdMS_TO_TICKS(500))',
            description: 'At tick 100, GoodBlinkTask requests a relative block of 500 ticks -> target wake tick = 600.',
            highlightCode: 'vTaskDelay(pdMS_TO_TICKS(500));',
            stateSummary: 'Current Tick: 100 | Target Wake: 600 | Task Removed from Ready'
          },
          {
            title: '2. Kernel Inserts into pxDelayedTaskList',
            description: 'TCB state list item value is set to 600 and inserted in ascending wake-time order.',
            highlightCode: 'prvAddCurrentTaskToDelayedList(500, pdFALSE);',
            stateSummary: 'GoodBlinkTask: BLOCKED | Delayed List Head: Tick 600'
          },
          {
            title: '3. Lower-Priority Tasks Run Immediately',
            description: 'PendSV switches CPU to lower-priority UART/UI tasks or Idle __WFI() sleep for the next 500 ms.',
            highlightCode: 'portYIELD_WITHIN_API();',
            stateSummary: 'CPU Usage by BlinkTask: 0.0% | Lower Priorities: Active'
          },
          {
            title: '4. Wakeup on Tick 600',
            description: 'SysTick matches xTickCount == 600, moves GoodBlinkTask back to Ready list, and resumes execution.',
            highlightCode: 'xTickCount == xNextTaskUnblockTime',
            stateSummary: 'Current Tick: 600 | GoodBlinkTask: READY -> RUNNING'
          }
        ],
        quiz: [
          {
            question: 'What happens if a Priority 4 task executes a 500 ms busy-wait loop instead of calling vTaskDelay()?',
            options: [
              'All tasks with Priority 0–3 are completely starved for 500 ms because the Priority 4 task never leaves the Running/Ready state.',
              'The RTOS automatically converts the for-loop into vTaskDelay().',
              'The Idle Task runs in parallel on the same single core.',
              'Priority 4 is automatically lowered to 0.'
            ],
            correctIndex: 0,
            explanation: 'A busy-wait loop keeps the high-priority task runnable, preventing the scheduler from ever dispatching lower-priority tasks.'
          },
          {
            question: 'Why does vTaskDelay(pdMS_TO_TICKS(100)) NOT guarantee an exact 10.0 Hz loop frequency?',
            options: [
              'Because the 100 ms delay is relative to when vTaskDelay() is called, so task execution time and preemption delays accumulate as drift.',
              'Because vTaskDelay() rounds down to whole seconds.',
              'Because SysTick stops counting while tasks are blocked.',
              'Because vTaskDelay() only works once per boot.'
            ],
            correctIndex: 0,
            explanation: 'vTaskDelay() adds the delay onto the current tick at call time, so any work or preemption before the call shifts the total period.'
          },
          {
            question: 'Passing 0 to vTaskDelay(0) does what in FreeRTOS?',
            options: [
              'Behaves like taskYIELD(), allowing equal-priority ready tasks to run without entering the Blocked list.',
              'Triggers a hard fault exception.',
              'Deletes the current task.',
              'Blocks forever.'
            ],
            correctIndex: 0,
            explanation: 'vTaskDelay(0) yields the processor to any other ready task of equal priority without adding a delay.'
          }
        ]
      },
      {
        id: 'scheduler_timing_t4',
        name: 'Exact Periodic Execution with vTaskDelayUntil()',
        desc: 'Eliminating cumulative timing drift in DSP, PID control, and telemetry sampling loops.',
        theory: `### Fixed-Frequency Execution with \`vTaskDelayUntil()\`
Whenever a task must execute at a **strict constant frequency** (e.g., sampling an accelerometer at 200 Hz or running a 1 kHz PID controller), \`vTaskDelay()\` is unsuitable because task execution time + preemption adds cumulative drift every cycle.

#### How \`vTaskDelayUntil(&pxPreviousWakeTime, xTimeIncrement)\` Works
* You initialize \`pxPreviousWakeTime = xTaskGetTickCount()\` **once before** entering \`for(;;)\`.
* On each call, the kernel computes the exact next absolute target: \`pxPreviousWakeTime + xTimeIncrement\`.
* Even if your task took 3 ms to compute or was preempted for 2 ms, the next wakeup stays locked to the **exact grid** (e.g. ticks 10, 20, 30, 40...)!
* **Automatic Update**: The kernel updates \`*pxPreviousWakeTime\` by reference automatically—never modify it manually inside the loop.`,
        code: `#include "FreeRTOS.h"
#include "task.h"

void vPidControlLoopTask(void *pvParameters) {
    // Capture baseline tick count ONCE before entering infinite loop
    TickType_t xLastWakeTime = xTaskGetTickCount();
    const TickType_t xSamplePeriod = pdMS_TO_TICKS(10); // Exact 100 Hz

    for (;;) {
        // Variable compute duration (e.g., 1 ms to 4 ms depending on load)
        float fSetpoint = ReadTargetPosition();
        float fFeedback = ReadEncoderCounts();
        DriveMotorPid(fSetpoint, fFeedback);

        // Sleeps ONLY the remaining fraction of the 10 ms period!
        // Returns pdTRUE if task actually delayed, pdFALSE if deadline was missed
        BaseType_t xWasDelayed = xTaskDelayUntil(&xLastWakeTime, xSamplePeriod);
    }
}`,
        simulationSpec: [
          {
            title: '1. Initialize Grid Anchor Before Loop',
            description: 'xLastWakeTime latches tick 1000. Period is fixed at 10 ticks (10 ms).',
            highlightCode: 'xLastWakeTime = xTaskGetTickCount(); // 1000',
            stateSummary: 'Grid Anchor: 1000 | Next Deadline Target: 1010'
          },
          {
            title: '2. Variable Workload Takes 3 ms',
            description: 'Encoder SPI read + PID math + brief preemption finishes at tick 1003 (3 ms spent).',
            highlightCode: 'DriveMotorPid(fSetpoint, fFeedback);',
            stateSummary: 'Current Tick: 1003 | Remaining Budget: 7 ticks'
          },
          {
            title: '3. xTaskDelayUntil Computes Exact Remainder',
            description: 'Kernel targets tick 1000 + 10 = 1010 -> sleeps only 7 ticks instead of 10!',
            highlightCode: 'xTaskDelayUntil(&xLastWakeTime, 10);',
            stateSummary: 'xLastWakeTime Updated -> 1010 | Sleeping: 7 ms'
          },
          {
            title: '4. Zero Cumulative Drift Over 10,000 Cycles',
            description: 'Cycle 10,000 executes at tick 101,000—exact 100.00 Hz average frequency preserved.',
            highlightCode: '// Next wake: 1010, 1020, 1030...',
            stateSummary: 'Drift Error: 0 ticks | Loop Frequency: Exact 100.00 Hz'
          }
        ],
        quiz: [
          {
            question: 'How does xTaskDelayUntil(&xLastWakeTime, 10) handle a cycle where the task spent 3 ticks executing before calling it?',
            options: [
              'It blocks the task for only 7 remaining ticks so the next wakeup stays locked on the 10-tick grid.',
              'It delays for 13 ticks to compensate.',
              'It always blocks for a full 10 ticks after the call.',
              'It skips the next cycle entirely.'
            ],
            correctIndex: 0,
            explanation: 'xTaskDelayUntil computes an absolute wake tick (*pxPreviousWakeTime + xTimeIncrement), automatically subtracting execution time.'
          },
          {
            question: 'Where must xLastWakeTime = xTaskGetTickCount() be called?',
            options: [
              'Once immediately before entering the task’s infinite for(;;) loop.',
              'Inside the for(;;) loop on every iteration.',
              'Inside vApplicationIdleHook().',
              'Before calling vTaskStartScheduler().'
            ],
            correctIndex: 0,
            explanation: 'Resetting xLastWakeTime inside the loop would defeat the absolute grid and turn it back into a drifting relative delay.'
          },
          {
            question: 'What does xTaskDelayUntil() return if the wake time had ALREADY passed before the function was called (an overrun)?',
            options: [
              'pdFALSE, without blocking, allowing the firmware to detect the deadline miss.',
              'pdTRUE, and sleeps for an extra cycle.',
              'It triggers a CPU reset.',
              'It returns the stack high-water mark.'
            ],
            correctIndex: 0,
            explanation: 'xTaskDelayUntil() returns pdFALSE when the target wake time is already in the past, letting you log or handle missed deadlines.'
          }
        ]
      }
    ]
  },
  {
    id: 'semaphores',
    number: 4,
    name: 'Semaphores & Direct Task Notifications',
    summary: 'ISR-to-task binary synchronization, counting resource pools, and ultra-fast direct-to-task notifications.',
    topics: [
      {
        id: 'semaphores_t1',
        name: 'Binary Semaphores for Deferred ISR Processing',
        desc: 'Handing off heavy hardware interrupt work to a high-priority handler task without stalling other IRQs.',
        theory: `### Deferred Interrupt Processing with Binary Semaphores
Interrupt Service Routines (ISRs) must execute as fast as possible because they preempt *every* task and block lower-priority interrupts. Parsing a 256-byte DMA UART packet or running an FFT inside an ISR ruins system latency.

#### The Deferred Processing Pattern
1. Create a Binary Semaphore (\`xSemaphoreCreateBinary()\`). Note: in modern FreeRTOS, it starts **empty (count = 0)**—ready to block immediately!
2. The **Handler Task** sits Blocked at \`xSemaphoreTake(xSem, portMAX_DELAY)\`, consuming **0% CPU** until hardware fires.
3. When the hardware interrupt fires, the tiny ISR reads the status flag, calls \`xSemaphoreGiveFromISR(xSem, &xHigherPriorityTaskWoken)\`, calls \`portYIELD_FROM_ISR()\`, and exits in microseconds.
4. The Handler Task immediately wakes up and processes the heavy data in **Task Context** (where blocking APIs and mutexes are safe!).`,
        code: `#include "FreeRTOS.h"
#include "semphr.h"
#include "task.h"

SemaphoreHandle_t xUartRxSem = NULL;

// Hardware ISR: ultra-short (< 2 us), defers parsing to task
void USART2_IRQHandler(void) {
    BaseType_t xHigherPrioWoken = pdFALSE;
    ClearUartRxInterruptFlag();

    // Signal handler task that a complete frame has arrived
    xSemaphoreGiveFromISR(xUartRxSem, &xHigherPrioWoken);

    // Yield immediately to vUartParserTask if it outranks interrupted task
    portYIELD_FROM_ISR(xHigherPrioWoken);
}

void vUartParserTask(void *pvParams) {
    for (;;) {
        if (xSemaphoreTake(xUartRxSem, portMAX_DELAY) == pdTRUE) {
            ParseModbusFrameAndRespond();
        }
    }
}`,
        simulationSpec: [
          {
            title: '1. Handler Task Sleeps on Empty Binary Semaphore',
            description: 'xUartRxSem count = 0. vUartParserTask blocks on xEventsWaitingToReceive list with 0% CPU usage.',
            highlightCode: 'xSemaphoreTake(xUartRxSem, portMAX_DELAY)',
            stateSummary: 'Sem Count: 0 | ParserTask: BLOCKED | Other Tasks: Running'
          },
          {
            title: '2. UART Hardware Interrupt Fires',
            description: 'Byte stream finishes; USART2_IRQHandler clears hardware IRQ flag and invokes xSemaphoreGiveFromISR().',
            highlightCode: 'xSemaphoreGiveFromISR(xUartRxSem, &xHigherPrioWoken);',
            stateSummary: 'Sem Count: 0 -> 1 | ParserTask Moved to Ready[4]'
          },
          {
            title: '3. ISR Triggers Immediate Context Switch',
            description: 'Because ParserTask (Prio 4) > interrupted task (Prio 1), xHigherPrioWoken is pdTRUE -> PendSV scheduled.',
            highlightCode: 'portYIELD_FROM_ISR(xHigherPrioWoken);',
            stateSummary: 'ISR Exits in 1.2 us | Context Switches to ParserTask'
          },
          {
            title: '4. Task Consumes Semaphore & Parses Data',
            description: 'xSemaphoreTake resets count 1 -> 0 and parses Modbus frame safely in normal task context.',
            highlightCode: 'ParseModbusFrameAndRespond();',
            stateSummary: 'Sem Count: 0 | ParserTask: RUNNING | Ready for Next IRQ'
          }
        ],
        quiz: [
          {
            question: 'What is the initial count of a semaphore created with xSemaphoreCreateBinary() in modern FreeRTOS?',
            options: [
              '0 (empty), so the first xSemaphoreTake() blocks until an ISR or task gives it.',
              '1 (available), so the first xSemaphoreTake() always succeeds immediately.',
              '10.',
              'Undefined random garbage.'
            ],
            correctIndex: 0,
            explanation: 'xSemaphoreCreateBinary() initializes the semaphore as empty (0) specifically for synchronization patterns where a task waits for an event.'
          },
          {
            question: 'Why should you NEVER call xSemaphoreGive() (non-FromISR version) inside an interrupt handler?',
            options: [
              'Non-FromISR APIs may try to yield inside IRQ context or use non-ISR-safe critical sections, corrupting kernel lists.',
              'xSemaphoreGive() only works for counting semaphores.',
              'xSemaphoreGive() takes 10 seconds to execute.',
              'The C linker forbids calling functions ending in Give from IRQ handlers.'
            ],
            correctIndex: 0,
            explanation: 'Interrupt handlers must strictly call FromISR-suffixed APIs so kernel interrupt masking and deferred PendSV yielding work safely.'
          },
          {
            question: 'What happens if a second UART interrupt fires BEFORE the handler task processes the first binary semaphore give?',
            options: [
              'The binary semaphore saturates at 1; the second event is latched as a single pending flag (events are NOT queued/counted).',
              'The semaphore count increments to 2.',
              'The CPU throws a HardFault.',
              'The first event is deleted and the task remains blocked.'
            ],
            correctIndex: 0,
            explanation: 'A binary semaphore has a maximum count of 1; if multiple interrupts can arrive before handling completes, use a Counting Semaphore or Queue.'
          }
        ]
      },
      {
        id: 'semaphores_t2',
        name: 'Counting Semaphores for Resource Pools & Event Counting',
        desc: 'Tracking multi-unit hardware pools (DMA channels, sockets) and latching bursts of rapid hardware events.',
        theory: `### Counting Semaphores (\`xSemaphoreCreateCounting\`)
Unlike a binary semaphore (max count = 1), a **Counting Semaphore** maintains an integer counter from \`0\` up to \`uxMaxCount\`. It serves two distinct engineering roles:

#### 1. Event Counting (Starts at \`0\`)
When rapid bursts of hardware interrupts arrive faster than a handler task can process them, a binary semaphore loses counts beyond 1. A counting semaphore initialized to \`0\` increments on every \`xSemaphoreGiveFromISR()\` up to \`uxMaxCount\`, ensuring every event is accounted for.

#### 2. Resource Pool Management (Starts at \`uxMaxCount\`)
Suppose your MCU has **3 identical DMA channels** or **4 network socket buffers** shared by 8 tasks:
* Initialize the counting semaphore with \`uxMaxCount = 3, uxInitialCount = 3\`.
* Any task needing a resource calls \`xSemaphoreTake()\` (count decrements \`3 -> 2 -> 1 -> 0\`).
* When count reaches \`0\`, the 4th requesting task **automatically blocks** until one of the 3 holders calls \`xSemaphoreGive()\`!`,
        code: `#include "FreeRTOS.h"
#include "semphr.h"

#define MAX_DMA_CHANNELS  3

SemaphoreHandle_t xDmaPoolSem = NULL;

void init_dma_pool(void) {
    // Resource pool mode: Max = 3, Initial available = 3
    xDmaPoolSem = xSemaphoreCreateCounting(MAX_DMA_CHANNELS, MAX_DMA_CHANNELS);
}

void vAudioStreamTask(void *pvParams) {
    for (;;) {
        // Wait up to 20 ms for any of the 3 DMA channels to become free
        if (xSemaphoreTake(xDmaPoolSem, pdMS_TO_TICKS(20)) == pdTRUE) {
            RunDmaTransfer();
            // Return channel back to the shared pool
            xSemaphoreGive(xDmaPoolSem);
        }
    }
}`,
        simulationSpec: [
          {
            title: '1. Pool Initialized with 3 Permits',
            description: 'xSemaphoreCreateCounting(3, 3) sets internal queue item count to 3 out of 3 max.',
            highlightCode: 'xSemaphoreCreateCounting(3, 3)',
            stateSummary: 'Available DMA Permits: 3 / 3 | Waiting Tasks: 0'
          },
          {
            title: '2. Three Concurrent Tasks Acquire Permits',
            description: 'Audio, SPI Flash, and ADC tasks each call xSemaphoreTake(), decrementing count 3 -> 2 -> 1 -> 0.',
            highlightCode: 'xSemaphoreTake(xDmaPoolSem, 20)',
            stateSummary: 'Available DMA Permits: 0 / 3 | 3 Tasks Active'
          },
          {
            title: '3. Fourth Task Blocks Automatically',
            description: 'Display task requests a 4th channel; since count == 0, Display blocks cleanly for up to 20 ms.',
            highlightCode: 'xSemaphoreTake(xDmaPoolSem, pdMS_TO_TICKS(20))',
            stateSummary: 'Available Permits: 0 | DisplayTask: BLOCKED (20 ms timeout)'
          },
          {
            title: '4. Release Unblocks Waiting Task',
            description: 'Audio finishes and calls xSemaphoreGive() -> count wakes DisplayTask immediately without polling.',
            highlightCode: 'xSemaphoreGive(xDmaPoolSem);',
            stateSummary: 'DisplayTask: WOKEN | Permits Used: 3 / 3'
          }
        ],
        quiz: [
          {
            question: 'How should uxInitialCount be configured when using a counting semaphore to manage a pool of 5 identical memory buffers?',
            options: [
              'uxMaxCount = 5, uxInitialCount = 5 (all 5 buffers initially available).',
              'uxMaxCount = 5, uxInitialCount = 0.',
              'uxMaxCount = 1, uxInitialCount = 5.',
              'uxMaxCount = 0, uxInitialCount = 0.'
            ],
            correctIndex: 0,
            explanation: 'For resource management, uxInitialCount equals the total number of available resources so the first 5 tasks can acquire them without blocking.'
          },
          {
            question: 'When using a counting semaphore to count incoming button/sensor pulses from an ISR, what should uxInitialCount be?',
            options: [
              '0, because zero events have occurred at startup.',
              'Equal to uxMaxCount.',
              'Negative one (-1).',
              'Equal to configMAX_PRIORITIES.'
            ],
            correctIndex: 0,
            explanation: 'In event-counting mode, the semaphore begins at 0 and increments each time the ISR gives the semaphore.'
          },
          {
            question: 'Does a counting semaphore support Priority Inheritance like a Mutex?',
            options: [
              'No; semaphores are for signaling/counting and do not track ownership or elevate priorities.',
              'Yes, every semaphore automatically enables priority inheritance.',
              'Only when uxMaxCount is greater than 10.',
              'Yes, if created inside an ISR.'
            ],
            correctIndex: 0,
            explanation: 'Only Mutexes implement ownership and priority inheritance; semaphores have no concept of an owning task because another task/ISR often gives them.'
          }
        ]
      },
      {
        id: 'semaphores_t3',
        name: 'Direct-to-Task Notifications (Zero-RAM Signaling)',
        desc: 'Replacing binary/counting semaphores with built-in TCB notification values that are 45% faster and use 0 extra heap.',
        theory: `### Direct-to-Task Notifications
Every FreeRTOS task TCB already contains a built-in 32-bit notification value and state flag (\`configUSE_TASK_NOTIFICATIONS = 1\`). Rather than allocating a separate ~80-byte binary semaphore on the heap, an ISR or task can signal a specific task **directly inside its TCB**!

#### Performance & Memory Benefits
* **Zero Extra RAM**: No \`xSemaphoreCreateBinary()\` call needed; uses 0 extra heap bytes.
* **~45% Faster Unblock**: \`xTaskNotifyGive()\` / \`vTaskNotifyGiveFromISR()\` bypasses intermediate semaphore queue structures and updates the target TCB directly.
* **Multi-Mode Versatility**: A single 32-bit notification can act as a binary semaphore, a counting semaphore (\`ulTaskNotifyTake(pdFALSE, ...)\`), an event bitmask (\`eSetBits\`), or a lightweight 32-bit mailbox (\`eSetValueWithOverwrite\`).

#### Trade-Off / When You Still Need a Semaphore
A Task Notification always targets **one specific known \`TaskHandle_t\`**. If *multiple* consumer tasks wait on the same event, you still need a Semaphore or Queue.`,
        code: `#include "FreeRTOS.h"
#include "task.h"

static TaskHandle_t xAdcWorkerHandle = NULL;

void ADC1_IRQHandler(void) {
    BaseType_t xHigherPrioWoken = pdFALSE;
    ClearAdcEocFlag();

    // Faster & zero-RAM replacement for xSemaphoreGiveFromISR()!
    vTaskNotifyGiveFromISR(xAdcWorkerHandle, &xHigherPrioWoken);
    portYIELD_FROM_ISR(xHigherPrioWoken);
}

void vAdcWorkerTask(void *pvParams) {
    for (;;) {
        // pdTRUE clears count to 0 (binary mode); pdFALSE decrements by 1 (counting mode)
        ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
        ProcessAdcSamples();
    }
}`,
        simulationSpec: [
          {
            title: '1. Task Blocks Directly on Its Own TCB',
            description: 'ulTaskNotifyTake() sets TCB->ucNotifyState = taskWAITING_NOTIFICATION with 0 extra kernel objects allocated.',
            highlightCode: 'ulTaskNotifyTake(pdTRUE, portMAX_DELAY);',
            stateSummary: 'TCB NotifyVal: 0 | NotifyState: WAITING | Extra RAM Used: 0 B'
          },
          {
            title: '2. ADC ISR Writes Directly to Target TCB',
            description: 'vTaskNotifyGiveFromISR() increments TCB->ulNotifiedValue directly without touching any semaphore queue.',
            highlightCode: 'vTaskNotifyGiveFromISR(xAdcWorkerHandle, &xHigherPrioWoken);',
            stateSummary: 'TCB NotifyVal: 1 | NotifyState: RECEIVED | ~45% Faster'
          },
          {
            title: '3. Immediate Context Switch to AdcWorker',
            description: 'Target task moves to Ready list and preempts lower-priority tasks via PendSV.',
            highlightCode: 'portYIELD_FROM_ISR(xHigherPrioWoken);',
            stateSummary: 'Active Task: AdcWorker | Latency Minimized'
          },
          {
            title: '4. Clear & Process ADC Data',
            description: 'ulTaskNotifyTake(pdTRUE, ...) resets notification count back to 0 and returns previous count.',
            highlightCode: 'ProcessAdcSamples();',
            stateSummary: 'TCB NotifyVal: 0 | NotifyState: NOT_WAITING'
          }
        ],
        quiz: [
          {
            question: 'What is the main architectural limitation of Direct-to-Task Notifications compared to a Binary Semaphore?',
            options: [
              'Only one specific target task (via its TaskHandle_t) can wait on a notification, whereas multiple tasks can wait on a single semaphore.',
              'Task notifications cannot be sent from an Interrupt Service Routine.',
              'Task notifications consume 512 bytes of extra heap per task.',
              'Task notifications only work on 64-bit processors.'
            ],
            correctIndex: 0,
            explanation: 'Because the notification state lives inside a specific task’s TCB, an ISR or sender must know that specific TaskHandle_t.'
          },
          {
            question: 'What is the difference between passing pdTRUE vs. pdFALSE as the first parameter to ulTaskNotifyTake()?',
            options: [
              'pdTRUE resets the count to zero (binary semaphore behavior); pdFALSE decrements the count by one (counting semaphore behavior).',
              'pdTRUE enables floating-point mode; pdFALSE disables interrupts.',
              'pdTRUE deletes the task after waking.',
              'There is no difference.'
            ],
            correctIndex: 0,
            explanation: 'xClearCountOnExit = pdTRUE acts like a binary latch, while pdFALSE decrements the count by 1 per call like a counting semaphore.'
          },
          {
            question: 'How much additional heap memory does creating a Direct-to-Task Notification consume?',
            options: [
              'Zero bytes, because the notification field is already built into every task’s TCB.',
              '88 bytes per notification.',
              '256 words.',
              '1 KB.'
            ],
            correctIndex: 0,
            explanation: 'Every TCB already includes the notification value and state when configUSE_TASK_NOTIFICATIONS is enabled.'
          }
        ]
      }
    ]
  },
  {
    id: 'mutex_priority',
    number: 5,
    name: 'Mutexes, Priority Inversion & Critical Sections',
    summary: 'Exclusive resource locking, priority inheritance protocols, recursive mutexes, deadlock avoidance, and critical sections.',
    topics: [
      {
        id: 'mutex_priority_t1',
        name: 'Mutexes vs. Binary Semaphores (Ownership & Locking)',
        desc: 'Why a Mutex enforces strict ownership for shared peripheral buses whereas Binary Semaphores are meant for signaling.',
        theory: `### Mutual Exclusion (Mutex) vs. Binary Semaphore
Although both a Mutex and a Binary Semaphore hold a binary token (0 or 1), they solve fundamentally different problems and are **not interchangeable**:

#### 1. Concept of Ownership
* **Mutex (\`xSemaphoreCreateMutex\`)**: Starts **available (1)**. Whoever calls \`xSemaphoreTake()\` becomes the **owner** of that mutex and **must be the exact same task** that calls \`xSemaphoreGive()\` after finishing with the shared resource (e.g., SPI bus or I2C EEPROM).
* **Binary Semaphore**: Has **no owner**. Task A (or an ISR) typically calls \`Give\`, while Task B calls \`Take\` to synchronize events.

#### 2. Why Mutexes CANNOT Be Used Inside ISRs
Because a Mutex implements **priority inheritance** (modifying TCB priorities) and requires **task ownership**, an Interrupt Service Routine—which is not a task and has no TCB—must **never** take or give a Mutex!

| Feature | Binary Semaphore | Mutex (\`xSemaphoreCreateMutex\`) |
| :--- | :--- | :--- |
| **Primary Purpose** | Event signaling / ISR sync | Guarding shared resources (I2C, SPI, UART) |
| **Initial State** | Empty (0) | Available (1) |
| **Ownership Enforced?** | No (any task/ISR can give) | Yes (taker must give it back) |
| **Priority Inheritance?** | No | Yes (prevents unbounded inversion) |
| **Safe Inside ISR?** | Yes (\`GiveFromISR\`) | **NO** (never use in ISRs) |`,
        code: `#include "FreeRTOS.h"
#include "semphr.h"

SemaphoreHandle_t xSpiBusMutex = NULL;

void init_spi_guard(void) {
    // Starts unlocked (count = 1) with priority inheritance enabled
    xSpiBusMutex = xSemaphoreCreateMutex();
}

bool WriteExternalFlash(uint32_t addr, const uint8_t *buf, size_t len) {
    // Acquire exclusive ownership of SPI1 bus (timeout 100 ms)
    if (xSemaphoreTake(xSpiBusMutex, pdMS_TO_TICKS(100)) == pdTRUE) {
        CS_Low();
        SpiTransmitBytes(addr, buf, len);
        CS_High();

        // ONLY the owning task returns the mutex
        xSemaphoreGive(xSpiBusMutex);
        return true;
    }
    return false; // Timed out waiting for SPI bus
}`,
        simulationSpec: [
          {
            title: '1. Mutex Initialized Available (Token = 1)',
            description: 'xSemaphoreCreateMutex() sets uxQueueType = MUTEX and initial count = 1, owner = NULL.',
            highlightCode: 'xSpiBusMutex = xSemaphoreCreateMutex();',
            stateSummary: 'Mutex Count: 1 (Free) | Owner TCB: NULL'
          },
          {
            title: '2. Task A Acquires Exclusive Ownership',
            description: 'Task A takes the mutex; kernel decrements count 1 -> 0 and records pxMutexHolder = TaskA.',
            highlightCode: 'xSemaphoreTake(xSpiBusMutex, pdMS_TO_TICKS(100))',
            stateSummary: 'Mutex Count: 0 (Locked) | Owner TCB: TaskA'
          },
          {
            title: '3. Task B Contends & Blocks Safely',
            description: 'Task B tries to access SPI1; because count == 0, Task B blocks without corrupting Task A’s SPI transfer.',
            highlightCode: 'Task B -> Blocked on xSpiBusMutex',
            stateSummary: 'SPI Bus Integrity: Protected | Task B: BLOCKED'
          },
          {
            title: '4. Task A Releases Mutex to Task B',
            description: 'Task A calls xSemaphoreGive(), clears pxMutexHolder, and wakes Task B to take ownership next.',
            highlightCode: 'xSemaphoreGive(xSpiBusMutex);',
            stateSummary: 'Owner TCB: TaskB | Zero SPI Bus Corruption'
          }
        ],
        quiz: [
          {
            question: 'Why must a Mutex NEVER be taken or given from inside an Interrupt Service Routine (ISR)?',
            options: [
              'Mutexes require task ownership and priority inheritance tied to a TCB, whereas an ISR has no TCB and cannot block.',
              'Mutexes are only implemented for x86 desktop processors.',
              'ISRs cannot write to SRAM.',
              'Mutexes always disable the SysTick interrupt.'
            ],
            correctIndex: 0,
            explanation: 'Mutex ownership and priority inheritance operate on Task Control Blocks; ISRs are hardware contexts without TCBs.'
          },
          {
            question: 'What initial state does xSemaphoreCreateMutex() create the mutex in?',
            options: [
              'Available (1), so the first task requesting the resource can lock it immediately.',
              'Empty (0), requiring an ISR to unlock it first.',
              'Suspended.',
              'Locked by the Idle Task.'
            ],
            correctIndex: 0,
            explanation: 'Because a mutex protects a free shared resource, it starts unlocked (1) so the first requester enters right away.'
          },
          {
            question: 'Which primitive should you choose when an SPI flash driver and a display driver share the same SPI1 peripheral?',
            options: [
              'A Mutex, because it enforces ownership and includes priority inheritance.',
              'A Binary Semaphore without timeouts.',
              'Two separate Idle hooks.',
              'xTaskCreateStatic() with shared stacks.'
            ],
            correctIndex: 0,
            explanation: 'A Mutex enforces exclusive access and prevents priority inversion across tasks sharing a peripheral bus.'
          }
        ]
      },
      {
        id: 'mutex_priority_t2',
        name: 'Priority Inversion & Priority Inheritance Protocol',
        desc: 'How a medium-priority task can starve a high-priority task, and how Priority Inheritance automatically resolves it.',
        theory: `### Understanding Unbounded Priority Inversion
Imagine three tasks sharing one CPU:
* **Task H (High Priority 5)**: Needs the I2C Mutex.
* **Task M (Medium Priority 3)**: Pure CPU math task (does NOT use I2C!).
* **Task L (Low Priority 1)**: Currently **holds** the I2C Mutex.

#### What Goes Wrong Without Priority Inheritance (e.g., Mars Pathfinder Bug!)
1. Task L locks the I2C Mutex.
2. Task H wakes up, tries to lock the I2C Mutex, and **Blocks** waiting for Task L.
3. Task M wakes up! Because Priority 3 > Task L's Priority 1, **Task M preempts Task L**!
4. Task L cannot run to release the mutex -> **Task H (Priority 5) is indirectly stalled by Task M (Priority 3) indefinitely!** This is *unbounded priority inversion*.

#### How Priority Inheritance Fixes It Automatically
When you use a FreeRTOS **Mutex** (\`xSemaphoreCreateMutex\`):
* The moment Task H (Prio 5) blocks on a mutex owned by Task L (Prio 1), the kernel **temporarily boosts Task L's priority up to 5** (\`uxPriority = 5\`, saving \`uxBasePriority = 1\`).
* Now Task M (Prio 3) **cannot preempt Task L**!
* Task L finishes its I2C transfer quickly, calls \`xSemaphoreGive()\`, drops smoothly back to its \`uxBasePriority = 1\`, and **Task H immediately runs**!`,
        code: `#include "FreeRTOS.h"
#include "semphr.h"

SemaphoreHandle_t xI2cMutex;

void vLowTask(void *p) { // Base Priority = 1
    for (;;) {
        xSemaphoreTake(xI2cMutex, portMAX_DELAY);
        // If HighTask (Prio 5) blocks here, kernel boosts LowTask -> Prio 5!
        ReadSlowI2cSensor();
        // Priority automatically restored from 5 back to 1 on Give()
        xSemaphoreGive(xI2cMutex);
        vTaskDelay(pdMS_TO_TICKS(200));
    }
}

void vMediumTask(void *p) { // Priority = 3 (Cannot preempt boosted LowTask!)
    for (;;) {
        RunHeavyFftMath();
        vTaskDelay(pdMS_TO_TICKS(50));
    }
}`,
        simulationSpec: [
          {
            title: '1. LowTask (Prio 1) Acquires I2C Mutex',
            description: 'LowTask owns xI2cMutex and begins an I2C bus transaction.',
            highlightCode: 'xSemaphoreTake(xI2cMutex, portMAX_DELAY);',
            stateSummary: 'LowTask Effective Prio: 1 (Base: 1) | Mutex Owner: LowTask'
          },
          {
            title: '2. HighTask (Prio 5) Contends -> Priority Inherited!',
            description: 'HighTask tries to take xI2cMutex and blocks; kernel executes vTaskPriorityInherit() boosting LowTask to Prio 5.',
            highlightCode: 'vTaskPriorityInherit(pxMutexHolder);',
            stateSummary: 'LowTask Effective Prio: 1 -> 5! | HighTask: BLOCKED'
          },
          {
            title: '3. MediumTask (Prio 3) Blocked from Preempting',
            description: 'MediumTask becomes Ready, but LowTask now runs at Prio 5 > 3, preventing unbounded priority inversion.',
            highlightCode: '// LowTask (Prio 5) > MediumTask (Prio 3)',
            stateSummary: 'Running: LowTask (Boosted Prio 5) | MediumTask: READY'
          },
          {
            title: '4. Disinherit on Release -> HighTask Runs',
            description: 'LowTask calls xSemaphoreGive(); kernel restores LowTask back to Base Prio 1 and immediately switches to HighTask (Prio 5).',
            highlightCode: 'xTaskPriorityDisinherit(pxMutexHolder);',
            stateSummary: 'LowTask Prio: 1 | Running: HighTask (Prio 5) | Inversion Solved!'
          }
        ],
        quiz: [
          {
            question: 'What causes "unbounded priority inversion" when using a binary semaphore instead of a mutex to guard a shared resource?',
            options: [
              'A medium-priority task unrelated to the resource can preempt the low-priority lock holder, stalling the high-priority waiter indefinitely.',
              'The high-priority task gets deleted automatically.',
              'The binary semaphore doubles in size.',
              'Interrupts are permanently disabled.'
            ],
            correctIndex: 0,
            explanation: 'Without priority inheritance, any medium-priority task outranks the low-priority lock holder and delays resource release arbitrarily long.'
          },
          {
            question: 'When does FreeRTOS restore a task’s boosted priority back to its original uxBasePriority?',
            options: [
              'When that task releases (gives) the mutex via xSemaphoreGive().',
              'Only after a hardware reset.',
              'When the Idle Task runs.',
              'Immediately before xSemaphoreTake() returns.'
            ],
            correctIndex: 0,
            explanation: 'xTaskPriorityDisinherit() restores the holder’s base priority as soon as it gives back the inherited mutex.'
          },
          {
            question: 'Which famous space mission suffered an inflight watchdog reset caused by priority inversion before enabling priority inheritance?',
            options: [
              'NASA Mars Pathfinder (1997).',
              'Apollo 11 Lunar Lander.',
              'Voyager 1.',
              'Hubble Space Telescope.'
            ],
            correctIndex: 0,
            explanation: 'Mars Pathfinder experienced repeated system resets on Mars due to priority inversion on its shared information bus mutex.'
          }
        ]
      },
      {
        id: 'mutex_priority_t3',
        name: 'Recursive Mutexes & Deadlock Prevention Strategies',
        desc: 'Avoiding self-deadlock with nested helper functions and preventing AB-BA circular waits across multiple locks.',
        theory: `### Self-Deadlock vs. Cross-Task Deadlock
A **Deadlock** permanently freezes two or more tasks waiting on locks held by each other.

#### 1. Self-Deadlock & Recursive Mutexes
Suppose \`UpdateConfig()\` locks \`xFlashMutex\`, then calls helper \`VerifyChecksum()\`, which *also* calls \`xSemaphoreTake(xFlashMutex)\`. With a standard mutex, the task **deadlocks waiting on itself**!
* **Solution**: \`xSemaphoreCreateRecursiveMutex()\` tracks a **recursion count** alongside the owner TCB. The same owning task can call \`xSemaphoreTakeRecursive()\` multiple times (incrementing count \`1 -> 2\`), and the mutex unlocks only after matching \`xSemaphoreGiveRecursive()\` calls (\`2 -> 1 -> 0\`).

#### 2. AB-BA Circular Deadlock & Prevention Rules
If Task 1 locks **Mutex A** then requests **Mutex B**, while Task 2 locks **Mutex B** then requests **Mutex A**, both freeze forever!
1. **Strict Lock Ordering**: Always acquire multiple locks in a global canonical order (e.g., always lock \`Mutex A\` *before* \`Mutex B\`).
2. **Bounded Timeouts**: Never pass \`portMAX_DELAY\` blindly on nested locks; use timeouts (e.g. \`pdMS_TO_TICKS(50)\`), release held locks on failure, and log/retry.`,
        code: `#include "FreeRTOS.h"
#include "semphr.h"

SemaphoreHandle_t xRecFlashMutex = NULL;

void LowLevelWriteSector(uint32_t addr) {
    // Re-entrant lock: succeeds immediately if caller already owns mutex!
    xSemaphoreTakeRecursive(xRecFlashMutex, portMAX_DELAY);
    ProgramFlashPage(addr);
    xSemaphoreGiveRecursive(xRecFlashMutex); // Count: 2 -> 1
}

void HighLevelSaveSettings(void) {
    xSemaphoreTakeRecursive(xRecFlashMutex, portMAX_DELAY); // Count: 0 -> 1
    EraseFlashSector(0);
    LowLevelWriteSector(0); // Nest count becomes 2 safely!
    xSemaphoreGiveRecursive(xRecFlashMutex); // Count: 1 -> 0 (Unlocked)
}`,
        simulationSpec: [
          {
            title: '1. Outer Function Acquires Recursive Mutex',
            description: 'HighLevelSaveSettings takes xRecFlashMutex -> Owner = Task1, Recursion Count = 1.',
            highlightCode: 'xSemaphoreTakeRecursive(xRecFlashMutex, ...);',
            stateSummary: 'Owner: Task1 | Recursion Depth: 1 | Status: LOCKED'
          },
          {
            title: '2. Nested Helper Re-Acquires Same Mutex',
            description: 'LowLevelWriteSector calls TakeRecursive; kernel sees Owner == pxCurrentTCB and increments depth instead of blocking.',
            highlightCode: '// Same owner -> Count: 1 -> 2 (No Deadlock!)',
            stateSummary: 'Owner: Task1 | Recursion Depth: 2 | Status: LOCKED'
          },
          {
            title: '3. Helper Gives Once (Still Locked!)',
            description: 'Helper finishes and calls GiveRecursive -> depth drops 2 -> 1. Other tasks remain safely blocked.',
            highlightCode: 'xSemaphoreGiveRecursive(xRecFlashMutex); // 2 -> 1',
            stateSummary: 'Owner: Task1 | Recursion Depth: 1 | Still Protected'
          },
          {
            title: '4. Outer Function Releases Final Count',
            description: 'Final GiveRecursive drops depth 1 -> 0, clearing Owner = NULL so waiting tasks can acquire.',
            highlightCode: 'xSemaphoreGiveRecursive(xRecFlashMutex); // 1 -> 0',
            stateSummary: 'Owner: NULL | Recursion Depth: 0 | Status: FREE'
          }
        ],
        quiz: [
          {
            question: 'What happens if Task A locks a STANDARD (non-recursive) mutex and calls a helper that tries to take the same mutex again?',
            options: [
              'Self-deadlock: Task A blocks waiting for itself to release the mutex.',
              'The mutex automatically converts into a recursive mutex.',
              'The second call silently succeeds.',
              'The compiler triggers a syntax error.'
            ],
            correctIndex: 0,
            explanation: 'A standard mutex has count 0 once taken; taking it again from the same task causes that task to block on itself.'
          },
          {
            question: 'What is the most effective architectural rule to eliminate AB-BA circular deadlocks between two mutexes?',
            options: [
              'Enforce a strict global lock acquisition order (e.g., always lock Mutex A before Mutex B everywhere).',
              'Use portMAX_DELAY on every take call.',
              'Replace all mutexes with global boolean variables.',
              'Run every task at Priority 0.'
            ],
            correctIndex: 0,
            explanation: 'Consistent lock ordering breaks the circular wait condition required for AB-BA deadlocks.'
          },
          {
            question: 'When a recursive mutex is taken 3 times by the same task, how many times must xSemaphoreGiveRecursive() be called before another task can acquire it?',
            options: [
              '3 times, matching the exact acquisition depth.',
              'Once.',
              'Twice.',
              'Zero times.'
            ],
            correctIndex: 0,
            explanation: 'Every xSemaphoreTakeRecursive() increments the nesting counter, so an equal number of xSemaphoreGiveRecursive() calls is required to unlock it.'
          }
        ]
      },
      {
        id: 'mutex_priority_t4',
        name: 'Critical Sections vs. Suspending the Scheduler',
        desc: 'Choosing between taskENTER_CRITICAL() (masking interrupts) and vTaskSuspendAll() (halting context switches).',
        theory: `### Lightweight Protection Without Blocking: Critical Sections vs. Scheduler Suspension
Sometimes a shared variable (like a 64-bit counter on a 32-bit MCU) takes only 10 CPU instructions to update, making a full Mutex overkill—or you need to protect data shared between a **Task and an ISR** (where Mutexes are illegal!).

#### 1. Critical Sections (\`taskENTER_CRITICAL()\` / \`taskEXIT_CRITICAL()\`)
* **Mechanism**: Masks interrupts up to \`configMAX_SYSCALL_INTERRUPT_PRIORITY\` (via Cortex-M \`BASEPRI\` register).
* **Protects Against**: **Both** other tasks AND RTOS-safe ISRs!
* **Constraint**: Keep extremely short (a few microseconds)! **Never** call FreeRTOS API functions inside a critical section, and use \`taskENTER_CRITICAL_FROM_ISR()\` inside interrupts.

#### 2. Suspending the Scheduler (\`vTaskSuspendAll()\` / \`xTaskResumeAll()\`)
* **Mechanism**: Halts **only context switches** while leaving **all hardware interrupts 100% enabled**!
* **Protects Against**: Other tasks (preventing preemption during a multi-step update), while UART/ADC ISRs still run with zero added latency.
* **Constraint**: Never call blocking FreeRTOS APIs (\`vTaskDelay\`, \`xQueueReceive(..., wait)\`) while the scheduler is suspended!`,
        code: `#include "FreeRTOS.h"
#include "task.h"

volatile uint64_t ullSharedEncoderTicks = 0; // Non-atomic on 32-bit MCU!

uint64_t ReadEncoderSafelyFromTask(void) {
    uint64_t ullCopy;

    // 1. Critical Section: Safe against BOTH tasks and ISRs (< 1 us)
    taskENTER_CRITICAL();
    ullCopy = ullSharedEncoderTicks;
    taskEXIT_CRITICAL();

    return ullCopy;
}

void UpdateMultiTableWithoutDisablingIRQs(void) {
    // 2. Suspend Scheduler: IRQs stay active, but no task switch occurs
    vTaskSuspendAll();
    SwapRoutingTablePointers();
    UpdateChecksumCache();
    xTaskResumeAll(); // Executes any pending PendSV switch missed during pause
}`,
        simulationSpec: [
          {
            title: '1. taskENTER_CRITICAL() Writes BASEPRI',
            description: 'Cortex-M BASEPRI register masks RTOS-priority interrupts and increments uxCriticalNesting to 1.',
            highlightCode: 'taskENTER_CRITICAL();',
            stateSummary: 'BASEPRI: Masked | Critical Nesting: 1 | Atomic Access Safe'
          },
          {
            title: '2. Non-Atomic 64-Bit Read Completes Safely',
            description: 'Two 32-bit LDR instructions read low and high words without any ISR tearing the 64-bit value mid-read.',
            highlightCode: 'ullCopy = ullSharedEncoderTicks;',
            stateSummary: '64-bit Value Torn? NO | Duration: < 300 ns'
          },
          {
            title: '3. taskEXIT_CRITICAL() Restores BASEPRI',
            description: 'Nesting decrements 1 -> 0 and BASEPRI resets to 0, re-enabling interrupts immediately.',
            highlightCode: 'taskEXIT_CRITICAL();',
            stateSummary: 'BASEPRI: 0 (Unmasked) | Critical Nesting: 0'
          },
          {
            title: '4. vTaskSuspendAll() Keeps IRQs Alive',
            description: 'Scheduler suspension increments uxSchedulerSuspended without masking hardware IRQs, deferring only task switches until xTaskResumeAll().',
            highlightCode: 'vTaskSuspendAll(); ... xTaskResumeAll();',
            stateSummary: 'ISRs: ACTIVE | Context Switches: Deferred Safely'
          }
        ],
        quiz: [
          {
            question: 'What is the main difference between taskENTER_CRITICAL() and vTaskSuspendAll()?',
            options: [
              'taskENTER_CRITICAL() masks RTOS-aware interrupts (protecting against ISRs too), whereas vTaskSuspendAll() only pauses task switches while leaving interrupts enabled.',
              'vTaskSuspendAll() disables hardware interrupts permanently.',
              'taskENTER_CRITICAL() is safe to wrap around a 500 ms vTaskDelay().',
              'There is no difference.'
            ],
            correctIndex: 0,
            explanation: 'Critical sections mask interrupts via BASEPRI (safe against ISRs), while scheduler suspension leaves hardware interrupts unblocked.'
          },
          {
            question: 'Why must a 64-bit integer shared between an ISR and a 32-bit task be read inside a critical section?',
            options: [
              'A 32-bit CPU takes two separate load instructions to read 64 bits; an ISR could modify the upper/lower half between those two reads ("value tearing").',
              '64-bit integers cannot be stored in SRAM without a critical section.',
              'Cortex-M CPUs reset if a 64-bit read happens outside BASEPRI.',
              'Because mutexes double the width to 128 bits.'
            ],
            correctIndex: 0,
            explanation: 'Non-atomic multi-instruction reads can suffer half-updated "tearing" if an ISR writes the variable mid-read.'
          },
          {
            question: 'What happens if you call vTaskDelay(10) inside a task while the scheduler is suspended by vTaskSuspendAll()?',
            options: [
              'Logic error/crash (configASSERT failure), because the kernel cannot switch away from the current task while the scheduler is suspended.',
              'The task delays normally and resumes the scheduler automatically.',
              'The delay runs at double speed.',
              'All interrupts are cleared.'
            ],
            correctIndex: 0,
            explanation: 'Blocking APIs must never be called inside a critical section or while the scheduler is suspended.'
          }
        ]
      }
    ]
  },
  {
    id: 'queue_ipc',
    number: 6,
    name: 'Inter-Task Communication (Queues & Buffers)',
    summary: 'Copy-by-value thread-safe FIFO queues, struct vs. pointer passing, Queue Sets, and lock-free Stream/Message Buffers.',
    topics: [
      {
        id: 'queue_ipc_t1',
        name: 'FIFO Queues (xQueueSend / xQueueReceive) & Copy-by-Value',
        desc: 'How FreeRTOS queues copy payloads safely between tasks without shared-memory race conditions.',
        theory: `### Thread-Safe Queues & Copy-by-Value Semantics
In an RTOS, **Queues** are the primary thread-safe pipeline for passing data between tasks (or from ISRs to tasks).

#### Why FreeRTOS Queues Copy-by-Value
When you call \`xQueueSend(xQueue, &myData, timeout)\`, FreeRTOS performs a \`memcpy()\` of \`uxItemSize\` bytes directly into the queue's internal ring buffer:
* **No Lifetime Bugs**: Even if \`myData\` was a local variable on the sender's stack and gets overwritten on the next loop iteration, the queued copy remains 100% intact!
* **Automatic Blocking**:
  - If the queue is **full**, a sender calling \`xQueueSend()\` blocks until space opens (or timeout expires).
  - If the queue is **empty**, a consumer calling \`xQueueReceive()\` blocks with **0% CPU** until an item arrives.
* **Priority-Ordered Wakeup**: If multiple tasks block waiting on the same queue, the **highest-priority** waiting task is woken first when data arrives.`,
        code: `#include "FreeRTOS.h"
#include "queue.h"

QueueHandle_t xSensorQueue = NULL;

void init_queues(void) {
    // Holds up to 10 uint32_t samples safely in internal ring buffer
    xSensorQueue = xQueueCreate(10, sizeof(uint32_t));
}

void vProducerTask(void *pvParams) {
    uint32_t ulSample = 0;
    for (;;) {
        ulSample = ReadAdcVoltageMv();
        // Copies 4 bytes by value; sender can immediately reuse ulSample
        xQueueSend(xSensorQueue, &ulSample, pdMS_TO_TICKS(10));
        vTaskDelay(pdMS_TO_TICKS(100));
    }
}

void vConsumerTask(void *pvParams) {
    uint32_t ulRxValue;
    for (;;) {
        // Sleeps with 0% CPU until an item arrives
        if (xQueueReceive(xSensorQueue, &ulRxValue, portMAX_DELAY) == pdPASS) {
            LogVoltageToDisplay(ulRxValue);
        }
    }
}`,
        simulationSpec: [
          {
            title: '1. Allocate Contiguous Ring Buffer',
            description: 'xQueueCreate(10, 4) allocates Queue_t header + 40-byte ring buffer in heap SRAM.',
            highlightCode: 'xQueueCreate(10, sizeof(uint32_t))',
            stateSummary: 'Queue Depth: 0 / 10 | Item Size: 4 B | Consumer: BLOCKED'
          },
          {
            title: '2. Producer Copies Sample by Value',
            description: 'xQueueSend() enters critical section, memcpy()s 4 bytes into pcWriteTo, and advances write pointer.',
            highlightCode: 'xQueueSend(xSensorQueue, &ulSample, 10);',
            stateSummary: 'Queue Depth: 1 / 10 | Payload Copied into Queue Storage'
          },
          {
            title: '3. Blocked Consumer Woken Immediately',
            description: 'Kernel detects ConsumerTask waiting on xTasksWaitingToReceive and moves it to Ready list.',
            highlightCode: 'xTaskRemoveFromEventList(...)',
            stateSummary: 'ConsumerTask: READY -> RUNNING'
          },
          {
            title: '4. Consumer Reads & Frees Slot',
            description: 'xQueueReceive() copies 4 bytes from pcReadFrom into ulRxValue and decrements uxMessagesWaiting 1 -> 0.',
            highlightCode: 'xQueueReceive(xSensorQueue, &ulRxValue, ...)',
            stateSummary: 'Queue Depth: 0 / 10 | ulRxValue Updated Safely'
          }
        ],
        quiz: [
          {
            question: 'What does "copy-by-value" in a FreeRTOS queue guarantee?',
            options: [
              'The sender can safely overwrite or reuse its local buffer immediately after xQueueSend() returns.',
              'The queue stores only memory pointers, requiring the sender to keep variables alive forever.',
              'Only global variables can be sent through queues.',
              'Each queue item can dynamically resize at runtime.'
            ],
            correctIndex: 0,
            explanation: 'Because xQueueSend copies the item bytes into the queue’s internal storage, the original variable is safe to reuse immediately.'
          },
          {
            question: 'If two tasks (Priority 2 and Priority 5) are both blocked waiting on the same empty queue, who wakes up when 1 item arrives?',
            options: [
              'The Priority 5 task wakes up first.',
              'Whichever task called xQueueReceive() earlier.',
              'Both tasks wake up and receive the same duplicate item.',
              'Priority 2 wakes up first.'
            ],
            correctIndex: 0,
            explanation: 'FreeRTOS queues wake the highest-priority blocked task waiting on the event list (FIFO order is used only as a tie-breaker for equal priorities).'
          },
          {
            question: 'What is the difference between xQueueReceive() and xQueuePeek()?',
            options: [
              'xQueueReceive() removes the item from the queue; xQueuePeek() reads a copy without removing it.',
              'xQueuePeek() deletes all items in the queue.',
              'xQueuePeek() only works from ISRs.',
              'xQueueReceive() sends data backward.'
            ],
            correctIndex: 0,
            explanation: 'xQueuePeek() lets a task inspect the front item while leaving it in the queue for another consumer.'
          }
        ]
      },
      {
        id: 'queue_ipc_t2',
        name: 'Passing Structs vs. Pointers Safely Through Queues',
        desc: 'Avoiding large memcpy() overhead on big buffers (camera frames, JSON) using zero-copy pointer ownership.',
        theory: `### Small Structs by Value vs. Large Buffers by Pointer
Copy-by-value is effortless for 4–32 byte structs (\`SensorPacket_t\`). However, queuing a **2 KB Ethernet frame or 10 KB camera buffer by value** would waste massive RAM and stall critical sections during \`memcpy()\`.

#### 1. Tagged Struct Pattern (Best for Small/Medium Messages)
Include a \`sourceId\` enum in a small struct when **multiple producers** send different types of events (e.g. Button, Temperature, CAN frame) into **one single consumer queue**.

#### 2. Zero-Copy Pointer Passing Rules (Best for Large Payloads)
To send a 2 KB buffer efficiently, create a queue of **pointers** (\`xQueueCreate(8, sizeof(uint8_t *))\`) and enforce strict **single-owner handoff**:
1. Producer allocates (from a fixed static pool or \`pvPortMalloc\`) and fills buffer.
2. Producer sends *only the 4-byte pointer* through the queue and **never touches that buffer again**.
3. Consumer receives pointer, processes buffer, and frees/returns it to the pool.`,
        code: `#include "FreeRTOS.h"
#include "queue.h"

typedef enum { SRC_TEMP, SRC_CAN_BUS, SRC_BUTTON } EventSource_t;

typedef struct {
    EventSource_t eSource;
    union {
        float fTemperatureC;
        uint32_t ulCanId;
        uint8_t ucPin;
    } uData;
} SystemEvent_t;

// Small tagged union struct (~8 bytes) -> safe & fast to copy by value!
QueueHandle_t xMainEventQueue = NULL;

void SendCanEvent(uint32_t id) {
    SystemEvent_t evt = { .eSource = SRC_CAN_BUS, .uData.ulCanId = id };
    xQueueSend(xMainEventQueue, &evt, 0);
}`,
        simulationSpec: [
          {
            title: '1. Multiple Producers Construct Tagged Structs',
            description: 'CAN task sets eSource = SRC_CAN_BUS; Temp task sets eSource = SRC_TEMP inside compact 8-byte SystemEvent_t.',
            highlightCode: 'SystemEvent_t evt = { .eSource = SRC_CAN_BUS, ... };',
            stateSummary: 'sizeof(SystemEvent_t): 8 bytes | Union Saves RAM'
          },
          {
            title: '2. Multiplexed into One Consumer Queue',
            description: 'Both producers send into xMainEventQueue; consumer needs only one switch(evt.eSource) dispatch loop.',
            highlightCode: 'xQueueSend(xMainEventQueue, &evt, 0);',
            stateSummary: 'Queue Items: [CAN, TEMP] | Consumer: Single Handler Task'
          },
          {
            title: '3. Zero-Copy Alternative for 2 KB Buffers',
            description: 'For large frames, queue stores 4-byte pointer; ownership transfers cleanly from Producer -> Consumer.',
            highlightCode: 'xQueueSend(xFramePtrQueue, &pBuf, 0);',
            stateSummary: 'Bytes Copied in Queue: 4 B instead of 2048 B'
          },
          {
            title: '4. Consumer Frees or Recycles Buffer',
            description: 'After parsing the frame, consumer frees buffer back to memory pool—zero data races.',
            highlightCode: 'vPortFree(pBuf);',
            stateSummary: 'Ownership Lifecycle: Clean & Race-Free'
          }
        ],
        quiz: [
          {
            question: 'Why should you pass a pointer through a queue instead of copying by value when transferring 4 KB audio/camera frames?',
            options: [
              'Copying 4 KB per send wastes huge SRAM for queue slots and locks interrupts for long memcpy() durations.',
              'FreeRTOS queues cannot hold structs larger than 4 bytes.',
              'Pointers automatically encrypt the payload.',
              'Copy-by-value only works for floating-point numbers.'
            ],
            correctIndex: 0,
            explanation: 'Queueing large buffers by value multiplies RAM usage by queue length and prolongs critical sections; queueing pointers achieves zero-copy transfer.'
          },
          {
            question: 'What strict rule must be followed when passing a buffer pointer through a queue?',
            options: [
              'Once the producer sends the pointer, it must never access that buffer again; only the consumer owns and frees it.',
              'Both producer and consumer should write to the buffer simultaneously.',
              'The pointer must point to a non-static stack variable inside an ISR.',
              'Always cast the pointer to float before sending.'
            ],
            correctIndex: 0,
            explanation: 'Single-owner handoff prevents concurrent read/write data races and premature frees.'
          },
          {
            question: 'What is the benefit of a "tagged union struct" in a FreeRTOS event queue?',
            options: [
              'A single consumer task can receive heterogeneous event types from many different producers cleanly.',
              'It eliminates the need for xQueueCreate().',
              'It forces all producers to share one stack.',
              'It disables task priorities.'
            ],
            correctIndex: 0,
            explanation: 'A tagged struct pairs an enum source tag with a union payload so one central task can handle diverse system events.'
          }
        ]
      },
      {
        id: 'queue_ipc_t3',
        name: 'Queue Sets for Multiplexing Multiple IPC Handles',
        desc: 'Waiting simultaneously on multiple independent queues and semaphores without polling.',
        theory: `### Waiting on Multiple Queues Without Polling
Suppose a single Manager Task needs to receive data from **both** \`xNetworkQueue\` and \`xButtonSem\`.
If it blocks on \`xQueueReceive(xNetworkQueue, portMAX_DELAY)\`, it will ignore \`xButtonSem\` until a network packet arrives! Conversely, polling both with \`timeout = 0\` burns 100% CPU.

#### The Queue Set Solution (\`xQueueCreateSet\`)
A **Queue Set** groups multiple queues and/or binary/counting semaphores into one multiplex handle:
1. Create the individual queues/semaphores first (they must be **empty** when added).
2. Create the set sized to the **sum of lengths** of all member queues + semaphores!
3. Add members via \`xQueueAddToSet()\`.
4. Block on \`xQueueSelectFromSet(xSet, portMAX_DELAY)\`. It returns the exact \`QueueSetMemberHandle_t\` that just received data, and you immediately read from that handle with \`timeout = 0\`!`,
        code: `#include "FreeRTOS.h"
#include "queue.h"
#include "semphr.h"

QueueHandle_t xUartQueue;
SemaphoreHandle_t xButtonSem;
QueueSetHandle_t xMainSet;

void init_multiplexer(void) {
    xUartQueue = xQueueCreate(5, sizeof(uint8_t));
    xButtonSem = xSemaphoreCreateBinary();

    // Set size MUST be >= sum of all member capacities (5 + 1 = 6)
    xMainSet = xQueueCreateSet(5 + 1);
    xQueueAddToSet(xUartQueue, xMainSet);
    xQueueAddToSet(xButtonSem, xMainSet);
}

void vDispatcherTask(void *pvParams) {
    for (;;) {
        // Sleep until ANY member has data or signal!
        QueueSetMemberHandle_t xReady = xQueueSelectFromSet(xMainSet, portMAX_DELAY);

        if (xReady == xUartQueue) {
            uint8_t byte;
            xQueueReceive(xUartQueue, &byte, 0);
        } else if (xReady == xButtonSem) {
            xSemaphoreTake(xButtonSem, 0);
        }
    }
}`,
        simulationSpec: [
          {
            title: '1. Create Members & Sum-Sized Queue Set',
            description: 'xMainSet created with capacity 6 (5 queue slots + 1 binary semaphore slot); both members added while empty.',
            highlightCode: 'xMainSet = xQueueCreateSet(5 + 1);',
            stateSummary: 'Set Capacity: 6 | Members: [xUartQueue, xButtonSem]'
          },
          {
            title: '2. Dispatcher Sleeps on xQueueSelectFromSet()',
            description: 'DispatcherTask blocks on xMainSet with 0% CPU until either UART or Button produces an event.',
            highlightCode: 'xQueueSelectFromSet(xMainSet, portMAX_DELAY)',
            stateSummary: 'DispatcherTask: BLOCKED | Polling Overhead: 0%'
          },
          {
            title: '3. Button ISR Signals -> Set Records Handle',
            description: 'When Button ISR gives xButtonSem, the kernel also pushes &xButtonSem into xMainSet automatically.',
            highlightCode: 'xSemaphoreGiveFromISR(xButtonSem, ...)',
            stateSummary: 'xMainSet Front Handle: xButtonSem | Dispatcher: WOKEN'
          },
          {
            title: '4. Read Exact Ready Member with 0 Timeout',
            description: 'Dispatcher compares returned handle == xButtonSem and takes it immediately with timeout 0.',
            highlightCode: 'xSemaphoreTake(xButtonSem, 0);',
            stateSummary: 'Event Consumed | Dispatcher Loops Back to Select'
          }
        ],
        quiz: [
          {
            question: 'How large must the uxEventQueueLength parameter of xQueueCreateSet() be?',
            options: [
              'At least the sum of the lengths of every queue and semaphore added to the set.',
              'Equal to the number of member queues (e.g., 2 for two queues).',
              'Always 1.',
              'Equal to configMAX_PRIORITIES.'
            ],
            correctIndex: 0,
            explanation: 'Every item sent to any member pushes a handle notification into the queue set, so the set must hold the sum of all member capacities.'
          },
          {
            question: 'After xQueueSelectFromSet() returns a member handle, what timeout should you pass when reading from that returned handle?',
            options: [
              '0, because xQueueSelectFromSet() already guaranteed that handle has data ready.',
              'portMAX_DELAY, twice.',
              '1000 ms minimum.',
              'You do not need to read from the member handle at all.'
            ],
            correctIndex: 0,
            explanation: 'The returned handle is guaranteed to contain at least one item/permit, so reading with timeout 0 succeeds immediately without blocking.'
          },
          {
            question: 'What is a prerequisite before calling xQueueAddToSet() on a queue or semaphore?',
            options: [
              'The queue or semaphore must be empty (contain 0 items/permits) when added.',
              'It must be full.',
              'It must be created as a recursive mutex.',
              'The scheduler must already be stopped.'
            ],
            correctIndex: 0,
            explanation: 'FreeRTOS requires member queues/semaphores to be empty when added so the queue set stays synchronized with their counts.'
          }
        ]
      },
      {
        id: 'queue_ipc_t4',
        name: 'Stream Buffers & Message Buffers (Lock-Free SPSC)',
        desc: 'High-throughput variable-length byte streams and packetized messages without full Queue overhead.',
        theory: `### Stream Buffers & Message Buffers
Introduced in FreeRTOS v10+, **Stream Buffers** and **Message Buffers** are ultra-lightweight ring buffers optimized specifically for **Single-Producer, Single-Consumer (SPSC)** scenarios (such as DMA UART RX -> Parser Task, or Core 0 -> Core 1 AMP).

#### Key Differences vs. Standard Queues
* **Zero Critical-Section Locking overhead** on SPSC updates (uses direct task notifications internally instead of full queue spin/lists).
* **Stream Buffer (\`xStreamBufferCreate\`)**: Continuous raw **byte stream** (like a TCP socket or serial pipe). \`xStreamBufferReceive()\` wakes once \`xTriggerLevelBytes\` accumulate.
* **Message Buffer (\`xMessageBufferCreate\`)**: Built atop Stream Buffers to transmit **variable-length discrete packets** (e.g. a 12-byte packet followed by a 180-byte packet). It automatically prefixes each message with a 4-byte length header so packets never fragment or merge!`,
        code: `#include "FreeRTOS.h"
#include "message_buffer.h"

MessageBufferHandle_t xBlePacketBuf = NULL;

void init_ble_buffer(void) {
    // 512-byte ring buffer supporting variable-size BLE packets
    xBlePacketBuf = xMessageBufferCreate(512);
}

void OnBlePacketFromISR(const uint8_t *rxBytes, size_t packetLen) {
    BaseType_t xHigherWoken = pdFALSE;
    // Automatically stores [4-byte len][rxBytes...] atomically
    xMessageBufferSendFromISR(xBlePacketBuf, rxBytes, packetLen, &xHigherWoken);
    portYIELD_FROM_ISR(xHigherWoken);
}

void vBleParserTask(void *pvParams) {
    uint8_t ucPacket[256];
    for (;;) {
        // Returns exact packetLen of one complete discrete message!
        size_t rxLen = xMessageBufferReceive(xBlePacketBuf, ucPacket, sizeof(ucPacket), portMAX_DELAY);
        if (rxLen > 0) HandleBlePayload(ucPacket, rxLen);
    }
}`,
        simulationSpec: [
          {
            title: '1. Allocate 512-Byte Ring Buffer',
            description: 'xMessageBufferCreate(512) creates an SPSC ring buffer with Head/Tail indices and no queue list overhead.',
            highlightCode: 'xBlePacketBuf = xMessageBufferCreate(512);',
            stateSummary: 'Free Bytes: 512 | Mode: Variable-Length Message Buffer'
          },
          {
            title: '2. ISR Writes Length Header + Payload',
            description: 'A 19-byte BLE packet arrives; SendFromISR writes 4-byte length (19) followed by the 19 payload bytes.',
            highlightCode: 'xMessageBufferSendFromISR(..., rxBytes, 19, ...)',
            stateSummary: 'Bytes Used: 23 (4 hdr + 19 data) | Reader Notified Directly'
          },
          {
            title: '3. Task Awakened via Direct Notification',
            description: 'Stream/Message buffers use built-in task notifications internally to unblock BleParserTask rapidly.',
            highlightCode: 'xMessageBufferReceive(..., sizeof(ucPacket), ...)',
            stateSummary: 'BleParserTask: WOKEN | Zero Queue Mutex Overhead'
          },
          {
            title: '4. Exact Discrete Packet Extracted',
            description: 'Receive reads the 4-byte header (19) and copies exactly 19 bytes into ucPacket, leaving subsequent packets separate.',
            highlightCode: 'HandleBlePayload(ucPacket, 19);',
            stateSummary: 'rxLen: 19 | Ring Tail Advanced by 23 Bytes'
          }
        ],
        quiz: [
          {
            question: 'What concurrency constraint must ALWAYS be respected when using FreeRTOS Stream Buffers or Message Buffers?',
            options: [
              'Single-Producer, Single-Consumer (only one writer task/ISR and one reader task at a time).',
              'They require at least 4 concurrent writers.',
              'They can only hold 1-byte items.',
              'They only work when preemption is turned off.'
            ],
            correctIndex: 0,
            explanation: 'Stream and Message Buffers omit multi-writer locking for speed, so they assume a single writer and a single reader (unless externally guarded).'
          },
          {
            question: 'How does a Message Buffer differ from a raw Stream Buffer?',
            options: [
              'A Message Buffer preserves discrete variable-length packet boundaries by automatically storing a length prefix per message.',
              'A Stream Buffer is only for C++ strings.',
              'A Message Buffer requires fixed-size items only.',
              'Stream Buffers cannot be used from ISRs.'
            ],
            correctIndex: 0,
            explanation: 'Stream Buffers treat data as an unstructured byte stream, while Message Buffers frame each write as an atomic variable-length packet.'
          },
          {
            question: 'What is the purpose of xTriggerLevelBytes in xStreamBufferCreate(size, triggerLevel)?',
            options: [
              'The minimum number of bytes that must accumulate in the buffer before a blocked receiver task is woken up.',
              'The maximum clock speed of the SPI bus.',
              'The size of the TCB stack in words.',
              'The number of CPU cores used.'
            ],
            correctIndex: 0,
            explanation: 'Setting a trigger level (e.g., 64 bytes) avoids waking the receiver on every single byte, batching work efficiently.'
          }
        ]
      }
    ]
  },
  {
    id: 'events_timers',
    number: 7,
    name: 'Event Groups & Software Timers',
    summary: 'Multi-bit AND/OR flag synchronization, multi-task rendezvous barriers, and daemon-driven software timers.',
    topics: [
      {
        id: 'events_timers_t1',
        name: 'Event Groups & Bitmask Synchronization (AND vs. OR)',
        desc: 'Waiting on combinations of multiple system flags (e.g., Wi-Fi Connected AND Sensor Ready) with a single kernel object.',
        theory: `### Multi-Flag Synchronization with Event Groups
Sometimes a task cannot proceed until **several independent events** have occurred—or until **any one** of several fault bits triggers. Using multiple binary semaphores for this is awkward and race-prone.

#### How \`EventGroupHandle_t\` Works
An Event Group holds a 24-bit bitmask (\`EventBits_t\`, bits \`0\`–\`23\` when \`configUSE_16_BIT_TICKS == 0\`).
* **OR Logic (\`xWaitForAllBits = pdFALSE\`)**: Task wakes up if *any* bit in \`uxBitsToWaitFor\` becomes 1 (e.g., \`BIT_UART_ERR | BIT_OVERTEMP\`).
* **AND Logic (\`xWaitForAllBits = pdTRUE\`)**: Task stays blocked until **every single bit** in \`uxBitsToWaitFor\` is 1 simultaneously (e.g., \`BIT_WIFI_UP | BIT_MQTT_READY | BIT_GPS_LOCK\`).
* **\`xClearOnExit\`**: Set \`pdTRUE\` to atomically clear the awaited bits on wakeup without race conditions!

> **ISR Note:** Calling \`xEventGroupSetBitsFromISR()\` actually defers bit-setting to the **RTOS Timer Daemon Task** (\`Tmr Svc\`) so ISRs stay deterministic and O(1)!`,
        code: `#include "FreeRTOS.h"
#include "event_groups.h"

#define BIT_WIFI_CONNECTED   ( 1 << 0 )
#define BIT_TIME_SYNCED      ( 1 << 1 )
#define BIT_SENSOR_READY     ( 1 << 2 )
#define ALL_BOOT_BITS        ( BIT_WIFI_CONNECTED | BIT_TIME_SYNCED | BIT_SENSOR_READY )

EventGroupHandle_t xSysEvents = NULL;

void vCloudUploadTask(void *pvParams) {
    for (;;) {
        // Wait until ALL 3 subsystems report ready simultaneously (AND logic)
        EventBits_t uxBits = xEventGroupWaitBits(
            xSysEvents,
            ALL_BOOT_BITS,
            pdFALSE, // Do not clear on exit (latch status)
            pdTRUE,  // Wait for ALL bits (AND)
            portMAX_DELAY
        );

        if ((uxBits & ALL_BOOT_BITS) == ALL_BOOT_BITS) {
            UploadBatchToCloud();
            vTaskDelay(pdMS_TO_TICKS(5000));
        }
    }
}`,
        simulationSpec: [
          {
            title: '1. Cloud Task Waits for ALL_BOOT_BITS (0b111)',
            description: 'xEventGroupWaitBits blocks CloudUploadTask with xWaitForAllBits = pdTRUE. Current mask is 0b000.',
            highlightCode: 'xEventGroupWaitBits(xSysEvents, 0x07, pdFALSE, pdTRUE, ...)',
            stateSummary: 'EventMask: 0b000 | Target: 0b111 | CloudTask: BLOCKED'
          },
          {
            title: '2. Wi-Fi & Sensor Tasks Set Bits 0 and 2',
            description: 'xEventGroupSetBits sets bit 0 and bit 2 -> EventMask = 0b101. CloudTask stays blocked since bit 1 is missing.',
            highlightCode: 'xEventGroupSetBits(xSysEvents, BIT_WIFI_CONNECTED);',
            stateSummary: 'EventMask: 0b101 | Missing: BIT_TIME_SYNCED | CloudTask: BLOCKED'
          },
          {
            title: '3. NTP Task Sets Final Bit 1',
            description: 'NTP task calls xEventGroupSetBits(BIT_TIME_SYNCED) -> EventMask becomes 0b111, satisfying AND condition!',
            highlightCode: 'xEventGroupSetBits(xSysEvents, BIT_TIME_SYNCED);',
            stateSummary: 'EventMask: 0b111 == Target | CloudTask: WOKEN'
          },
          {
            title: '4. Cloud Upload Proceeds Safely',
            description: 'CloudUploadTask wakes immediately knowing Wi-Fi, NTP time, and Sensors are all online.',
            highlightCode: 'UploadBatchToCloud();',
            stateSummary: 'CloudTask: RUNNING | Zero Polling Overhead'
          }
        ],
        quiz: [
          {
            question: 'How many usable user event bits does an Event Group provide on a 32-bit MCU (configUSE_16_BIT_TICKS == 0)?',
            options: [
              '24 bits (bits 0 through 23; the upper 8 bits are reserved for kernel control flags).',
              '32 bits.',
              '8 bits.',
              '64 bits.'
            ],
            correctIndex: 0,
            explanation: 'EventBits_t is 32 bits wide when 16-bit ticks are off, with the top 8 bits reserved internally by FreeRTOS, leaving 24 application bits.'
          },
          {
            question: 'Why does xEventGroupSetBitsFromISR() require Software Timers (configUSE_TIMERS = 1) to be enabled?',
            options: [
              'Setting bits can wake multiple blocked tasks in non-deterministic time, so the ISR defers the bit-set to the RTOS Timer Daemon task.',
              'Event groups only work once per timer tick.',
              'Event bits decay to zero unless refreshed by a timer.',
              'ISRs cannot read global variables.'
            ],
            correctIndex: 0,
            explanation: 'Scanning and waking an unbounded list of waiting tasks inside an ISR would violate deterministic IRQ latency, so FreeRTOS delegates it via the Timer command queue.'
          },
          {
            question: 'Which parameter controls whether xEventGroupWaitBits() uses AND logic vs. OR logic?',
            options: [
              'xWaitForAllBits (pdTRUE for AND, pdFALSE for OR).',
              'xClearOnExit.',
              'xTicksToWait.',
              'uxBitsToWaitFor.'
            ],
            correctIndex: 0,
            explanation: 'Setting xWaitForAllBits to pdTRUE waits until every specified bit is set simultaneously; pdFALSE wakes on any single matching bit.'
          }
        ]
      },
      {
        id: 'events_timers_t2',
        name: 'Task Rendezvous & Synchronization Barriers',
        desc: 'Coordinating multiple tasks to reach a synchronization point together with xEventGroupSync().',
        theory: `### Multi-Task Rendezvous with \`xEventGroupSync()\`
In parallel pipelines (for instance, 3 tasks calibrating IMU, GPS, and Barometer simultaneously before takeoff), all three tasks must **wait for each other** at a synchronization barrier before any of them proceeds.

#### Why \`SetBits()\` + \`WaitBits()\` Alone Has a Race Condition
If Task A calls \`xEventGroupSetBits()\` and then separately calls \`xEventGroupWaitBits()\`, a higher-priority task could preempt in between and clear the bit before Task A even enters \`WaitBits()\`!

#### Atomic Rendezvous: \`xEventGroupSync()\`
\`xEventGroupSync(xGroup, uxBitsToSet, uxBitsToWaitFor, xTicksToWait)\` performs both operations **atomically** in one kernel call:
1. Sets this task's bit (\`uxBitsToSet\`).
2. Waits until ALL bits in \`uxBitsToWaitFor\` are set.
3. **Atomically clears** \`uxBitsToWaitFor\` once all tasks reach the barrier so every task proceeds together!`,
        code: `#include "FreeRTOS.h"
#include "event_groups.h"

#define TASK_0_BIT  ( 1 << 0 )
#define TASK_1_BIT  ( 1 << 1 )
#define TASK_2_BIT  ( 1 << 2 )
#define ALL_SYNC    ( TASK_0_BIT | TASK_1_BIT | TASK_2_BIT )

EventGroupHandle_t xRendezvousGroup;

void vCalibrationWorker(void *pvParam) {
    uint32_t myBit = (uint32_t)(uintptr_t)pvParam;

    for (;;) {
        RunLocalSensorSelfTest();

        // Atomically announce "I am ready" AND wait for the other 2 tasks!
        xEventGroupSync(xRendezvousGroup, myBit, ALL_SYNC, portMAX_DELAY);

        // Guaranteed: ALL 3 tasks reached this exact line together!
        BeginSynchronizedFlightLoop();
    }
}`,
        simulationSpec: [
          {
            title: '1. Task 0 Reaches Barrier First',
            description: 'Task 0 finishes self-test, sets BIT_0 atomically, sees mask 0b001 != 0b111, and blocks.',
            highlightCode: 'xEventGroupSync(grp, BIT_0, 0x07, portMAX_DELAY)',
            stateSummary: 'Mask: 0b001 | Blocked at Barrier: [Task 0]'
          },
          {
            title: '2. Task 1 Reaches Barrier Second',
            description: 'Task 1 sets BIT_1 atomically, sees mask 0b011 != 0b111, and blocks beside Task 0.',
            highlightCode: 'xEventGroupSync(grp, BIT_1, 0x07, portMAX_DELAY)',
            stateSummary: 'Mask: 0b011 | Blocked at Barrier: [Task 0, Task 1]'
          },
          {
            title: '3. Task 2 Completes the Rendezvous',
            description: 'Task 2 sets BIT_2 -> mask hits 0b111! Kernel immediately unblocks Task 0 and Task 1 and never blocks Task 2.',
            highlightCode: 'xEventGroupSync(grp, BIT_2, 0x07, portMAX_DELAY)',
            stateSummary: 'Mask: 0b111 -> Auto-Cleared to 0b000 | All 3 Tasks READY!'
          },
          {
            title: '4. Synchronized Execution Begins',
            description: 'All 3 tasks exit xEventGroupSync() in priority order with barrier automatically reset for the next cycle.',
            highlightCode: 'BeginSynchronizedFlightLoop();',
            stateSummary: 'Barrier Reset: 0b000 | Synchronized Takeoff Active'
          }
        ],
        quiz: [
          {
            question: 'What problem does xEventGroupSync() solve compared to calling xEventGroupSetBits() followed by xEventGroupWaitBits()?',
            options: [
              'It makes setting your own bit and waiting for all peer bits atomic, preventing race conditions between the two calls.',
              'It runs inside an interrupt handler.',
              'It eliminates the need to create an Event Group first.',
              'It increases the event group width to 64 bits.'
            ],
            correctIndex: 0,
            explanation: 'Calling SetBits and WaitBits separately allows preemption or missed clears between them; xEventGroupSync executes them atomically.'
          },
          {
            question: 'When the final task completes the rendezvous in xEventGroupSync(), what happens to the synchronization bits?',
            options: [
              'All bits in uxBitsToWaitFor are automatically cleared back to 0 so the barrier is ready to reuse.',
              'They stay set at 1 forever.',
              'The event group is deleted automatically.',
              'Only the lowest bit is cleared.'
            ],
            correctIndex: 0,
            explanation: 'xEventGroupSync clears uxBitsToWaitFor on exit automatically when synchronization succeeds.'
          },
          {
            question: 'If Task 0 calls xEventGroupSync() with a 100 ms timeout and Task 2 crashes, what happens to Task 0?',
            options: [
              'Task 0 unblocks after 100 ms and returns an EventBits_t value where ALL_SYNC bits are NOT all set.',
              'Task 0 remains blocked forever.',
              'Task 0 crashes with a HardFault.',
              'Task 0 deletes Task 2.'
            ],
            correctIndex: 0,
            explanation: 'Checking the return value against uxBitsToWaitFor lets tasks detect barrier timeouts gracefully.'
          }
        ]
      },
      {
        id: 'events_timers_t3',
        name: 'Software Timers: One-Shot vs. Auto-Reload & Timer Daemon',
        desc: 'Running deferred callbacks on schedule without dedicating a full task stack to every timeout.',
        theory: `### FreeRTOS Software Timers & the Daemon Task
Creating a full RTOS task (with a 1 KB stack) just to blink an LED or turn off a backlight after 5 seconds wastes SRAM. **Software Timers** let you schedule dozens of **One-Shot** (fires once, e.g., button debounce or screen sleep) or **Auto-Reload** (periodic heartbeat) callbacks managed by a **single shared Timer Service ("Tmr Svc") task**.

#### Architecture of the Timer Daemon
* When \`configUSE_TIMERS = 1\`, the kernel creates \`Tmr Svc\` at priority \`configTIMER_TASK_PRIORITY\` and a command queue of length \`configTIMER_QUEUE_LENGTH\`.
* Functions like \`xTimerStart()\`, \`xTimerStop()\`, and \`xTimerReset()\` do **not** manipulate timer lists directly—they push a command onto the **Timer Command Queue**!

#### Mandatory Callback Rule
Because all timer callbacks execute sequentially inside the **single Timer Service task**, a timer callback **MUST NEVER block** (never call \`vTaskDelay()\` or wait on a queue with a non-zero timeout), or it will stall every other software timer in the system!`,
        code: `#include "FreeRTOS.h"
#include "timers.h"

TimerHandle_t xBacklightTimer = NULL;
TimerHandle_t xHeartbeatTimer = NULL;

// Callback runs in Tmr Svc task context -> MUST NOT BLOCK!
void vBacklightTimeoutCb(TimerHandle_t xTimer) {
    SetLcdBacklightPwm(0); // Turn off screen after 10s inactivity
}

void vHeartbeatCb(TimerHandle_t xTimer) {
    ToggleStatusLed();     // Runs every 500 ms automatically
}

void init_timers_and_button_reset(void) {
    xBacklightTimer = xTimerCreate("LcdOff", pdMS_TO_TICKS(10000), pdFALSE, 0, vBacklightTimeoutCb); // One-shot
    xHeartbeatTimer = xTimerCreate("Led",    pdMS_TO_TICKS(500),   pdTRUE,  0, vHeartbeatCb);        // Auto-reload
    xTimerStart(xHeartbeatTimer, 0);
}

void OnUserKeyPress(void) {
    SetLcdBacklightPwm(100);
    // Restart 10-second inactivity countdown cleanly!
    xTimerReset(xBacklightTimer, 0);
}`,
        simulationSpec: [
          {
            title: '1. Create One-Shot & Auto-Reload Timers',
            description: 'xBacklightTimer (uxAutoReload=pdFALSE) and xHeartbeatTimer (pdTRUE) allocated with tiny ~48-byte structs.',
            highlightCode: 'xTimerCreate("LcdOff", 10000, pdFALSE, ...)',
            stateSummary: 'Tmr Svc Task: Created | Timer Command Queue: Empty'
          },
          {
            title: '2. xTimerReset() Pushes Command to Queue',
            description: 'User presses key; xTimerReset sends tmrCOMMAND_RESET into xTimerQueue and wakes Timer Daemon.',
            highlightCode: 'xTimerReset(xBacklightTimer, 0);',
            stateSummary: 'Command Queued: RESET(LcdOff) | Expiry: Now + 10000 ticks'
          },
          {
            title: '3. Auto-Reload Heartbeat Fires Every 500 ms',
            description: 'Tmr Svc sleeps until earliest expiry (500 ms), calls vHeartbeatCb(), and automatically re-arms for +500 ms.',
            highlightCode: 'vHeartbeatCb() -> ToggleStatusLed();',
            stateSummary: 'Heartbeat Fired | Auto-Rearmed: +500 ticks | Backlight Remaining: 9.5s'
          },
          {
            title: '4. One-Shot Expiry Turns Off Backlight',
            description: 'At 10,000 ms without reset, vBacklightTimeoutCb() turns off LCD and moves to dormant state.',
            highlightCode: 'SetLcdBacklightPwm(0);',
            stateSummary: 'xBacklightTimer: DORMANT | Total Tasks Saved: 2 Stacks'
          }
        ],
        quiz: [
          {
            question: 'Why must a FreeRTOS software timer callback function NEVER call vTaskDelay() or block on a semaphore?',
            options: [
              'All timer callbacks execute sequentially inside the single shared Timer Service task; blocking stalls every other timer.',
              'Timer callbacks run inside the HardFault handler.',
              'vTaskDelay() resets the timer period to zero.',
              'The linker forbids calling vTaskDelay() from functions taking TimerHandle_t.'
            ],
            correctIndex: 0,
            explanation: 'Because one Timer Service daemon runs all timer callbacks in order, blocking inside one callback delays all other software timers.'
          },
          {
            question: 'What is the difference between a One-Shot timer (uxAutoReload = pdFALSE) and an Auto-Reload timer (pdTRUE)?',
            options: [
              'One-Shot enters Dormant state after expiring once; Auto-Reload restarts automatically until explicitly stopped.',
              'One-Shot timers run at double priority.',
              'Auto-Reload timers execute inside hardware interrupts.',
              'One-Shot timers automatically delete themselves upon expiry.'
            ],
            correctIndex: 0,
            explanation: 'One-shot timers require manual xTimerStart/xTimerReset to fire again, whereas auto-reload timers repeat periodically.'
          },
          {
            question: 'How does xTimerStartFromISR() communicate with the Timer Daemon without blocking?',
            options: [
              'It posts a timer command into the Timer Command Queue via xQueueSendToBackFromISR().',
              'It invokes the timer callback directly inside the ISR.',
              'It modifies the Idle Task stack.',
              'It disables SysTick temporarily.'
            ],
            correctIndex: 0,
            explanation: 'All timer control APIs send command messages to the Timer Command Queue for deterministic execution by Tmr Svc.'
          }
        ]
      }
    ]
  },
  {
    id: 'isr_rtos',
    number: 8,
    name: 'Interrupt Handling (ISRs) in RTOS',
    summary: 'FromISR API contract, ARM Cortex-M configMAX_SYSCALL_INTERRUPT_PRIORITY & NVIC masking, and zero-jitter ISRs.',
    topics: [
      {
        id: 'isr_rtos_t1',
        name: 'FromISR API Rules & pxHigherPriorityTaskWoken',
        desc: 'Why FreeRTOS separates task APIs from FromISR APIs and how deferred yielding keeps interrupts deterministic.',
        theory: `### Why FreeRTOS Has Separate \`FromISR\` APIs
Standard RTOS functions like \`xQueueSend()\` take a \`xTicksToWait\` timeout and invoke \`taskENTER_CRITICAL()\`. Inside an Interrupt Service Routine (ISR):
* **An ISR CANNOT block**: There is no TCB to put in a Delayed list!
* **An ISR CANNOT trigger an immediate inline yield**: Swapping task contexts *mid-ISR* would break hardware interrupt stack nesting.

#### How \`pxHigherPriorityTaskWoken\` Solves This
Every ISR-safe RTOS API (\`xQueueSendFromISR\`, \`xSemaphoreGiveFromISR\`, \`vTaskNotifyGiveFromISR\`) accepts a pointer \`&xHigherPriorityTaskWoken\` (initialized to \`pdFALSE\`):
1. If giving/sending unblocks a task whose priority is **higher than** (or equal to) the currently interrupted task, the kernel sets \`*pxHigherPriorityTaskWoken = pdTRUE\`.
2. At the very end of the ISR, calling \`portYIELD_FROM_ISR(xHigherPriorityTaskWoken)\` sets the **PendSV** bit **only if** a switch is actually needed—returning directly to the higher-priority woken task as soon as the ISR finishes!`,
        code: `#include "FreeRTOS.h"
#include "queue.h"

QueueHandle_t xRxByteQueue;

void UART1_IRQHandler(void) {
    // MUST initialize to pdFALSE on every ISR entry!
    BaseType_t xHigherPriorityTaskWoken = pdFALSE;

    while (UartRxFifoNotEmpty()) {
        uint8_t ucByte = ReadUartDataReg();
        // Never blocks; safe for hardware interrupt context
        xQueueSendToBackFromISR(xRxByteQueue, &ucByte, &xHigherPriorityTaskWoken);
    }

    // Schedules PendSV ONLY if a higher-priority task was unblocked
    portYIELD_FROM_ISR(xHigherPriorityTaskWoken);
}`,
        simulationSpec: [
          {
            title: '1. Initialize Flag & Drain Hardware FIFO',
            description: 'xHigherPriorityTaskWoken starts pdFALSE; ISR reads incoming byte from UART DR register.',
            highlightCode: 'BaseType_t xHigherPriorityTaskWoken = pdFALSE;',
            stateSummary: 'Context: Handler Mode (UART1 IRQ) | Interrupted Task: Idle (Prio 0)'
          },
          {
            title: '2. Enqueue Byte Without Blocking',
            description: 'xQueueSendToBackFromISR copies byte into queue and wakes UartParserTask (Prio 4 > Idle Prio 0).',
            highlightCode: 'xQueueSendToBackFromISR(..., &xHigherPriorityTaskWoken);',
            stateSummary: 'xHigherPriorityTaskWoken: pdTRUE | ParserTask: READY'
          },
          {
            title: '3. Set PendSV on ISR Exit',
            description: 'portYIELD_FROM_ISR(pdTRUE) writes SCB->ICSR.PENDSVSET = 1 before returning from exception.',
            highlightCode: 'portYIELD_FROM_ISR(xHigherPriorityTaskWoken);',
            stateSummary: 'PendSV Pending | Return Directly to ParserTask Next'
          },
          {
            title: '4. Zero Wasted Tick Delay',
            description: 'Instead of waiting up to 1 ms for the next SysTick, ParserTask begins running within microseconds of UART RX.',
            highlightCode: '// Immediate jump Idle -> UART1_IRQ -> PendSV -> ParserTask',
            stateSummary: 'Wakeup Latency: ~2 us | Deterministic Real-Time Response'
          }
        ],
        quiz: [
          {
            question: 'What happens if you omit portYIELD_FROM_ISR(xHigherPriorityTaskWoken) at the end of an ISR that calls xQueueSendFromISR()?',
            options: [
              'The woken high-priority task stays Ready and does not run until the NEXT SysTick interrupt (adding up to 1 tick of latency).',
              'The woken task crashes immediately.',
              'The queue item is discarded.',
              'xHigherPriorityTaskWoken automatically calls vTaskDelay().'
            ],
            correctIndex: 0,
            explanation: 'Without portYIELD_FROM_ISR(), PendSV is not pended at ISR exit, delaying the context switch until the next SysTick or yield.'
          },
          {
            question: 'Why must xHigherPriorityTaskWoken always be initialized to pdFALSE inside the ISR?',
            options: [
              'Because the FromISR API only writes pdTRUE to it when a switch is needed; it never resets it to pdFALSE.',
              'Because pdTRUE disables the UART peripheral.',
              'Because C compilers disallow uninitialized stack booleans.',
              'To clear the interrupt flag in hardware.'
            ],
            correctIndex: 0,
            explanation: 'FreeRTOS FromISR functions only ever set *pxHigherPriorityTaskWoken = pdTRUE; leaving it uninitialized causes spurious PendSV switches.'
          },
          {
            question: 'Can xQueueSendFromISR() ever wait for space if the queue is already full?',
            options: [
              'No; it immediately returns errQUEUE_FULL because interrupts cannot enter the Blocked state.',
              'Yes, up to 10 ms.',
              'Yes, it triggers portMAX_DELAY.',
              'It overwrites the Idle Task stack.'
            ],
            correctIndex: 0,
            explanation: 'ISRs do not belong to any task TCB and can never block; if a queue is full, xQueueSendFromISR returns errQUEUE_FULL immediately.'
          }
        ]
      },
      {
        id: 'isr_rtos_t2',
        name: 'Cortex-M configMAX_SYSCALL_INTERRUPT_PRIORITY & NVIC Masking',
        desc: 'Avoiding the #1 Cortex-M RTOS crash: configuring NVIC priorities vs. kernel critical section masking.',
        theory: `### The Most Common Cortex-M RTOS Bug
On ARM Cortex-M processors, **numerically LOWER priority numbers mean HIGHER hardware urgency** (Priority \`0\` is the highest possible hardware interrupt; Priority \`15\` is the lowest on a 4-bit NVIC!).

#### How Kernel Masking (\`BASEPRI\`) Splits Interrupts Into Two Zones
FreeRTOS uses \`configMAX_SYSCALL_INTERRUPT_PRIORITY\` (e.g., NVIC priority **5**) inside \`taskENTER_CRITICAL()\` by setting \`BASEPRI\` to 5:
1. **RTOS-Aware Zone (Numerical Priorities 5 to 15)**:
   - Masked briefly during \`taskENTER_CRITICAL()\`.
   - **ALLOWED** to call \`...FromISR()\` FreeRTOS APIs!
2. **Ultra-Fast Non-RTOS Zone (Numerical Priorities 0 to 4)**:
   - **NEVER masked** by FreeRTOS critical sections — guarantees **zero-jitter hardware latency** for motor commutation or high-speed PWM!
   - **STRICTLY FORBIDDEN** from calling ANY FreeRTOS API (even \`FromISR\`), or kernel linked lists will be corrupted and trigger \`configASSERT()\`!

> **Deadly Default Trap:** By default, STM32Cube / CMSIS sets every peripheral NVIC priority to **0**! Leaving a UART IRQ at Priority 0 and calling \`xQueueSendFromISR()\` WILL randomly corrupt kernel memory unless you explicitly configure NVIC priority >= \`configLIBRARY_MAX_SYSCALL_INTERRUPT_PRIORITY\` (e.g., 5)!`,
        code: `// FreeRTOSConfig.h (4 priority bits on STM32F4 / L4)
#define configPRIO_BITS                         4
#define configLIBRARY_LOWEST_INTERRUPT_PRIORITY 15
#define configLIBRARY_MAX_SYSCALL_INTERRUPT_PRIORITY 5
#define configKERNEL_INTERRUPT_PRIORITY         ( 15 << (8 - configPRIO_BITS) )
#define configMAX_SYSCALL_INTERRUPT_PRIORITY    (  5 << (8 - configPRIO_BITS) )

void configure_nvic_safely(void) {
    // 1. Motor Current Fault IRQ (Prio 1 < 5): Zero jitter, NEVER calls RTOS APIs!
    HAL_NVIC_SetPriority(ADC_IRQn, 1, 0);

    // 2. UART RX IRQ (Prio 6 >= 5): Safe to call xQueueSendFromISR()!
    HAL_NVIC_SetPriority(USART2_IRQn, 6, 0);
    // WRONG: HAL_NVIC_SetPriority(USART2_IRQn, 0, 0); -> Corrupts Kernel Lists!
}`,
        simulationSpec: [
          {
            title: '1. Kernel Enters Critical Section (BASEPRI = 5)',
            description: 'While modifying ReadyList, kernel sets BASEPRI = 5 (shifted into upper 4 bits = 0x50).',
            highlightCode: 'portDISABLE_INTERRUPTS(); // BASEPRI = 0x50',
            stateSummary: 'IRQs 5..15: MASKED | IRQs 0..4: UNMASKED (Zero Jitter)'
          },
          {
            title: '2. Motor ADC IRQ (Prio 1) Preempts Critical Section!',
            description: 'Because 1 < 5, hardware ADC fault runs immediately with zero RTOS jitter and touches NO FreeRTOS APIs.',
            highlightCode: 'ADC_IRQHandler() // Prio 1 -> No FreeRTOS calls!',
            stateSummary: 'ADC Latency: < 12 cycles | Kernel Lists: Untouched & Safe'
          },
          {
            title: '3. UART2 IRQ (Prio 6) Waits Safely for Critical Exit',
            description: 'Because 6 >= 5, UART2 waits the ~300 ns until taskEXIT_CRITICAL() resets BASEPRI = 0.',
            highlightCode: 'taskEXIT_CRITICAL(); // BASEPRI = 0',
            stateSummary: 'BASEPRI: 0 | UART2 Fires Cleanly'
          },
          {
            title: '4. UART2 Safely Calls xQueueSendFromISR()',
            description: 'With kernel lists consistent, UART2 enqueues data and triggers configASSERT pass.',
            highlightCode: 'xQueueSendToBackFromISR(...); // Prio 6 >= 5 OK!',
            stateSummary: 'Kernel Integrity: 100% Verified | Zero Corruption'
          }
        ],
        quiz: [
          {
            question: 'On ARM Cortex-M, if configLIBRARY_MAX_SYSCALL_INTERRUPT_PRIORITY is 5, which NVIC interrupt priorities are ALLOWED to call FreeRTOS FromISR() APIs?',
            options: [
              'Numerical priorities 5 through 15 (lower hardware urgency than 5).',
              'Numerical priorities 0 through 4.',
              'Only Priority 0.',
              'All priorities 0 through 15.'
            ],
            correctIndex: 0,
            explanation: 'On Cortex-M, higher numbers mean lower hardware priority; FreeRTOS masks >= 5 in BASEPRI, so only interrupts at 5–15 are serialized safely for RTOS APIs.'
          },
          {
            question: 'What happens if an interrupt configured at NVIC Priority 0 calls xSemaphoreGiveFromISR()?',
            options: [
              'It can preempt inside taskENTER_CRITICAL() and corrupt kernel linked lists (usually caught by configASSERT).',
              'It runs faster without any side effects.',
              'FreeRTOS automatically changes its NVIC priority to 5.',
              'The semaphore doubles its count.'
            ],
            correctIndex: 0,
            explanation: 'Priority 0 cannot be masked by BASEPRI, so calling RTOS APIs from Priority 0 creates a race condition against kernel critical sections.'
          },
          {
            question: 'What is the advantage of placing a high-speed motor PWM/ADC fault ISR at NVIC Priority 1 (< max syscall 5)?',
            options: [
              'FreeRTOS critical sections never delay or add jitter to that critical hardware interrupt.',
              'It allows that ISR to call vTaskDelay().',
              'It allocates a private 4 KB stack for the ISR.',
              'It eliminates the need for PendSV.'
            ],
            correctIndex: 0,
            explanation: 'Interrupts above max syscall priority (0–4) are never masked by the RTOS, giving bare-metal zero-jitter hardware determinism.'
          }
        ]
      },
      {
        id: 'isr_rtos_t3',
        name: 'Deferred Interrupt Handling Architecture',
        desc: 'Splitting real-time hardware capture (Top Half in ISR) from protocol decoding (Bottom Half in Task).',
        theory: `### Top-Half / Bottom-Half Interrupt Architecture
When designing high-reliability embedded systems (CAN bus gateways, Ethernet stacks, SPI sensor hubs), follow the **Top-Half / Bottom-Half split**:

#### Top Half (Hardware ISR — Target < 5 µs)
* Reads minimal hardware status/data registers before they overwrite.
* Clears hardware IRQ pending flag.
* Pushes raw timestamped data into a DMA ring buffer, Stream Buffer, or Task Notification.
* Signals Bottom Half and exits immediately via \`portYIELD_FROM_ISR()\`.

#### Bottom Half (High-Priority RTOS Handler Task)
* Runs at high task priority (e.g., Priority 6 out of 8) so it starts immediately after ISR exit.
* Safe to take **Mutexes**, allocate buffers, run CRC32 checks, parse JSON/Protobuf, or call blocking I2C/SPI drivers.
* Prevents starving other hardware interrupts (like USB or timers) while heavy parsing runs!`,
        code: `#include "FreeRTOS.h"
#include "task.h"

static volatile uint16_t usLatestAdcRaw = 0;
static TaskHandle_t xDspTaskHandle = NULL;

// TOP HALF: Runs in ~800 ns inside IRQ context
void DMA1_Channel1_IRQHandler(void) {
    BaseType_t xWoken = pdFALSE;
    if (DMA_TransferComplete()) {
        ClearDmaFlag();
        // Notify DSP task with latest sample value directly!
        xTaskNotifyFromISR(xDspTaskHandle, usLatestAdcRaw, eSetValueWithOverwrite, &xWoken);
        portYIELD_FROM_ISR(xWoken);
    }
}

// BOTTOM HALF: Heavy floating-point FIR filter & Mutex-protected logging
void vDspBottomHalfTask(void *pvParams) {
    uint32_t ulSample;
    for (;;) {
        if (xTaskNotifyWait(0, 0, &ulSample, portMAX_DELAY) == pdTRUE) {
            float fFiltered = RunFloatingPointFirFilter((uint16_t)ulSample);
            PublishFilteredReadingWithMutex(fFiltered);
        }
    }
}`,
        simulationSpec: [
          {
            title: '1. Top-Half DMA IRQ Fires',
            description: 'DMA completes ADC sampling; IRQ handler clears flag and writes sample into DspTask notification value.',
            highlightCode: 'xTaskNotifyFromISR(xDspTaskHandle, usLatestAdcRaw, ...)',
            stateSummary: 'ISR Time: 800 ns | Other IRQs Unblocked Immediately'
          },
          {
            title: '2. Immediate Transition to Bottom-Half Task',
            description: 'PendSV yields out of Handler Mode directly into vDspBottomHalfTask (Priority 6).',
            highlightCode: 'portYIELD_FROM_ISR(xWoken);',
            stateSummary: 'Context: Thread Mode (DspTask) | Hardware IRQs Enabled'
          },
          {
            title: '3. Heavy DSP Math Runs Preemptibly',
            description: 'FIR filtering executes in task context; if a higher-urgency CAN IRQ arrives mid-filter, CAN runs without delay.',
            highlightCode: 'RunFloatingPointFirFilter((uint16_t)ulSample);',
            stateSummary: 'FPU Active | System Interrupt Latency: Unharmed'
          },
          {
            title: '4. Mutex-Protected Storage Safe in Task Context',
            description: 'Bottom Half safely acquires a Mutex to log results—impossible inside a raw ISR.',
            highlightCode: 'PublishFilteredReadingWithMutex(fFiltered);',
            stateSummary: 'Cycle Complete | DspTask Returns to Wait State'
          }
        ],
        quiz: [
          {
            question: 'Why should heavy protocol parsing (e.g., JSON or CRC32 over 1 KB) be placed in a Bottom-Half task rather than directly inside the Top-Half ISR?',
            options: [
              'Keeping ISRs tiny prevents blocking other hardware interrupts and allows the Bottom-Half task to use Mutexes and blocking APIs.',
              'ISRs cannot access arrays in C.',
              'The ARM FPU cannot execute math instructions.',
              'Tasks run at higher hardware priority than interrupts.'
            ],
            correctIndex: 0,
            explanation: 'Long ISRs lock out equal/lower hardware interrupts and cannot take Mutexes; deferring work to a high-priority task preserves system responsiveness.'
          },
          {
            question: 'What priority should a Bottom-Half deferred interrupt handler task normally have?',
            options: [
              'Higher than general application tasks (e.g., UI/logging) so it executes right after the ISR exits.',
              'Priority 0 (same as Idle Task).',
              'Negative priority.',
              'It does not need a priority.'
            ],
            correctIndex: 0,
            explanation: 'Assigning high task priority ensures portYIELD_FROM_ISR() switches straight into the Bottom-Half task ahead of background work.'
          },
          {
            question: 'What does eSetValueWithOverwrite do in xTaskNotifyFromISR()?',
            options: [
              'Writes the 32-bit value directly into the target task’s notification mailbox even if the previous value was not yet read.',
              'Blocks the ISR until the previous notification is consumed.',
              'Clears the task’s stack memory.',
              'Allocates a new queue.'
            ],
            correctIndex: 0,
            explanation: 'eSetValueWithOverwrite acts like a single-item mailbox that always holds the freshest sensor sample without blocking.'
          }
        ]
      }
    ]
  },
  {
    id: 'mem_safety',
    number: 9,
    name: 'Memory Management & Stack Safety',
    summary: 'Comparing FreeRTOS heap_1 through heap_5 allocators, stack high-water marks, and runtime overflow traps.',
    topics: [
      {
        id: 'mem_safety_t1',
        name: 'FreeRTOS Heap Architectures (heap_1 through heap_5)',
        desc: 'Choosing the exact memory allocator matching your firmware’s fragmentation, thread-safety, and SRAM region needs.',
        theory: `### Why Standard \`malloc()\` Is Dangerous in RTOS
Standard C \`newlib malloc()\` is **not thread-safe** out of the box, has non-deterministic execution time, and can suffer severe fragmentation on 32 KB MCUs. FreeRTOS ships **5 distinct heap implementations** (\`heap_1.c\` to \`heap_5.c\`) wrapping \`pvPortMalloc()\` inside scheduler suspension:

| Allocator | Supports \`vPortFree()\`? | Coalesces Adjacent Free Blocks? | Key Use Case |
| :--- | :--- | :--- | :--- |
| **\`heap_1\`** | **No** (Allocate-only) | N/A | Safety-critical systems that create all tasks/queues at boot and never delete them |
| **\`heap_2\`** | Yes (Best-fit) | **No** (Fragments over varied sizes) | Legacy apps creating/deleting fixed-size objects only |
| **\`heap_3\`** | Yes | Depends on C lib | Wraps standard C \`malloc/free\` in \`vTaskSuspendAll()\` |
| **\`heap_4\`** | **Yes** (First-fit) | **Yes** (Merges adjacent free blocks) | **Default production choice**: minimizes fragmentation across variable sizes |
| **\`heap_5\`** | **Yes** | **Yes** | Non-contiguous SRAM banks (e.g. STM32 SRAM1 + CCMRAM) |`,
        code: `#include "FreeRTOS.h"
#include "task.h"

// Example: Configuring heap_5 across two separate physical SRAM banks on STM32!
// Bank 1 (64 KB Main SRAM) + Bank 2 (32 KB Core-Coupled SRAM)
static uint8_t ucHeapBank1[64 * 1024];
static uint8_t ucHeapBank2[32 * 1024] __attribute__((section(".ccmram")));

void init_multi_region_heap5(void) {
    // Must be ordered from lowest to highest physical memory address!
    const HeapRegion_t xHeapRegions[] = {
        { ucHeapBank1, sizeof(ucHeapBank1) },
        { ucHeapBank2, sizeof(ucHeapBank2) },
        { NULL, 0 } // Terminates region array
    };

    vPortDefineHeapRegions(xHeapRegions);
}

void print_heap_telemetry(void) {
    size_t xFreeNow = xPortGetFreeHeapSize();
    size_t xLowestEver = xPortGetMinimumEverFreeHeapSize();
}`,
        simulationSpec: [
          {
            title: '1. Define Non-Contiguous Regions (heap_5)',
            description: 'vPortDefineHeapRegions() links two physically separated SRAM blocks into a single unified FreeRTOS heap.',
            highlightCode: 'vPortDefineHeapRegions(xHeapRegions);',
            stateSummary: 'Total Unified Heap: 96 KB across 2 SRAM Banks'
          },
          {
            title: '2. Allocate Variable Task Stacks',
            description: 'pvPortMalloc() suspends scheduler, finds first-fit block, splits remainder, and updates xFreeBytesRemaining.',
            highlightCode: 'pvPortMalloc(2048);',
            stateSummary: 'Allocated: 2048 B | Free Remaining: 94 KB'
          },
          {
            title: '3. Free Adjacent Blocks & Coalesce',
            description: 'When two neighboring blocks are freed via vPortFree(), heap_4/heap_5 merge them back into one large contiguous block.',
            highlightCode: 'prvInsertBlockIntoFreeList(pxLink);',
            stateSummary: 'Adjacent Blocks Merged | Fragmentation Prevented'
          },
          {
            title: '4. Audit Minimum Ever Free Watermark',
            description: 'xPortGetMinimumEverFreeHeapSize() reveals worst-case peak RAM consumption across uptime.',
            highlightCode: 'xPortGetMinimumEverFreeHeapSize()',
            stateSummary: 'Peak Heap Margin Checked | Zero Heap Exhaustion'
          }
        ],
        quiz: [
          {
            question: 'Which FreeRTOS heap allocator is recommended as the default for general applications that dynamically allocate and free variable-sized blocks?',
            options: [
              'heap_4, because it coalesces adjacent free blocks to prevent fragmentation.',
              'heap_1, because it frees blocks fastest.',
              'heap_2, because it merges all blocks.',
              'heap_3, because it uses zero SRAM.'
            ],
            correctIndex: 0,
            explanation: 'heap_4 implements first-fit allocation with adjacent-block coalescing, keeping fragmentation low.'
          },
          {
            question: 'When should you choose heap_5 over heap_4?',
            options: [
              'When your microcontroller’s available SRAM is split across two or more non-contiguous physical address regions.',
              'When you want to disable vPortFree().',
              'When running on an 8-bit Arduino Uno.',
              'When you want to allocate memory from inside ISRs.'
            ],
            correctIndex: 0,
            explanation: 'heap_5 extends heap_4’s coalescing algorithm across multiple non-adjacent memory regions via vPortDefineHeapRegions().'
          },
          {
            question: 'Why do safety-critical systems sometimes use heap_1?',
            options: [
              'heap_1 is completely deterministic, tiny, and forbids vPortFree(), ensuring zero fragmentation after boot.',
              'heap_1 automatically repairs stack overflows.',
              'heap_1 stores the heap inside Flash memory.',
              'heap_1 allows dynamic resizing of running stacks.'
            ],
            correctIndex: 0,
            explanation: 'Allocating everything once at boot with heap_1 ensures deterministic startup and eliminates free-list corruption or fragmentation.'
          }
        ]
      },
      {
        id: 'mem_safety_t2',
        name: 'Stack Sizing & High-Water Mark Profiling',
        desc: 'Measuring actual worst-case stack consumption per task using uxTaskGetStackHighWaterMark().',
        theory: `### How Deep Should Each Task Stack Be?
Guessing task stack sizes is risky:
* **Too small**: Local variables, nested \`printf()\` calls, or interrupt frames overflow past the bottom of the stack and silently corrupt adjacent TCBs or global variables!
* **Too large**: Wastes scarce MCU SRAM.

#### Profiling with \`uxTaskGetStackHighWaterMark()\`
When FreeRTOS creates a task, it fills the entire stack buffer with a magic pattern (\`0xA5A5A5A5\`). After exercising your task through its **worst-case call depth** (error paths, \`snprintf\`, deep callbacks):
* Call \`uxTaskGetStackHighWaterMark(xHandle)\` (requires \`INCLUDE_uxTaskGetStackHighWaterMark = 1\`).
* It scans upward from the stack limit and counts how many \`0xA5\` words remain **untouched**!
* **Interpretation**: It returns the **minimum remaining free stack space** in *words*. If it returns \`12\` words (48 bytes on Cortex-M), you are dangerously close to an overflow! Aim for at least 20–25% headroom.`,
        code: `#include "FreeRTOS.h"
#include "task.h"
#include <stdio.h>

TaskHandle_t xParserHandle = NULL;

void vHealthMonitorTask(void *pvParams) {
    for (;;) {
        // Returns minimum EVER free words remaining on xParserHandle's stack
        UBaseType_t uxFreeWords = uxTaskGetStackHighWaterMark(xParserHandle);
        uint32_t ulFreeBytes = uxFreeWords * sizeof(StackType_t);

        printf("[STACK] Parser Min Free Headroom: %lu bytes\\n", ulFreeBytes);
        if (ulFreeBytes < 64) {
            LogWarning("CRITICAL: Parser stack nearly exhausted!");
        }
        vTaskDelay(pdMS_TO_TICKS(5000));
    }
}`,
        simulationSpec: [
          {
            title: '1. Stack Painted with 0xA5 Pattern at Boot',
            description: 'At xTaskCreate(), all 512 words of ParserTask stack are pre-filled with 0xA5A5A5A5.',
            highlightCode: 'memset(pxNewTCB->pxStack, 0xA5, ...)',
            stateSummary: 'Allocated: 2048 B | Painted 0xA5: 100% of Stack'
          },
          {
            title: '2. Deep Call + snprintf() Consumes Stack',
            description: 'Calling snprintf() allocates internal formatting buffers on the stack, overwriting 0xA5 down to 1600 bytes deep.',
            highlightCode: 'snprintf(buf, 128, "Val: %.2f", x);',
            stateSummary: 'Peak Stack Depth: 1600 B | Remaining 0xA5 Zone: 448 B'
          },
          {
            title: '3. Function Returns, Stack Pointer Shrinks Back',
            description: 'Even after snprintf returns and SP moves back up, the overwritten memory stays non-0xA5, preserving the watermark.',
            highlightCode: '// Peak depth permanently recorded in SRAM bytes',
            stateSummary: 'Current Stack Used: 120 B | Historical Peak: 1600 B'
          },
          {
            title: '4. High-Water Mark Reports 112 Free Words',
            description: 'uxTaskGetStackHighWaterMark() scans from stack base until first non-0xA5 byte -> reports 112 words (448 bytes).',
            highlightCode: 'uxTaskGetStackHighWaterMark(xParserHandle)',
            stateSummary: 'Min Free Margin: 448 B (21.8% Headroom) -> Healthy!'
          }
        ],
        quiz: [
          {
            question: 'What does uxTaskGetStackHighWaterMark() actually return?',
            options: [
              'The minimum amount of unused stack space (in words) that has ever remained at the task’s deepest execution point.',
              'The maximum number of bytes the task used.',
              'The current CPU temperature.',
              'The heap allocation address of the task.'
            ],
            correctIndex: 0,
            explanation: 'A smaller high-water mark means less free stack left (closer to overflowing); 0 means the stack has already hit or crossed its boundary.'
          },
          {
            question: 'How does FreeRTOS track historical stack usage without slowing down every function call?',
            options: [
              'It pre-fills the stack with 0xA5 bytes at task creation and counts intact 0xA5 bytes later on demand.',
              'It logs every PUSH and POP instruction to Flash.',
              'It runs a background check every microsecond.',
              'It hooks into GCC’s printf parser.'
            ],
            correctIndex: 0,
            explanation: 'Painting the stack with 0xA5 at initialization costs zero runtime overhead during normal execution and reveals peak depth on demand.'
          },
          {
            question: 'Why does calling standard C printf() or snprintf() inside a small task frequently cause stack overflows?',
            options: [
              'Standard libc formatting functions allocate large internal buffers and deep call chains (~500–1500+ bytes) on the caller’s stack.',
              'printf() disables the RTOS scheduler.',
              'printf() allocates a new task for every character.',
              'snprintf() writes directly to the TCB.'
            ],
            correctIndex: 0,
            explanation: 'Newlib printf/float formatting uses substantial stack space; always size stacks accordingly or avoid float printf in tiny tasks.'
          }
        ]
      },
      {
        id: 'mem_safety_t3',
        name: 'Runtime Stack Overflow Detection & Hooks',
        desc: 'Catching silent SRAM corruption immediately with configCHECK_FOR_STACK_OVERFLOW methods 1 and 2.',
        theory: `### Catching Stack Overflows Before They Corrupt Data
A stack overflow on an embedded MCU without an MMU does not throw a polite exception—it silently overwrites adjacent TCBs or global variables, causing baffling bugs minutes later.

#### FreeRTOS Overflow Detection Modes (\`configCHECK_FOR_STACK_OVERFLOW\`)
On every context switch out of a task, the kernel can inspect that task's stack:
* **Method \`1\` (Fast)**: Checks whether the saved Stack Pointer (\`pxTopOfStack\`) is currently out of bounds beyond \`pxStack\`. Very fast, **but** misses temporary mid-execution overflows if SP already returned back inside bounds before the context switch!
* **Method \`2\` (Recommended during Dev/QA)**: Verifies that the **last 16 bytes** at the bottom of the stack still contain the untouched \`0xA5A5A5A5\` canary pattern! Even if a deep function overflowed and returned, the corrupted canary triggers \`vApplicationStackOverflowHook(xTask, pcTaskName)\` immediately!`,
        code: `// FreeRTOSConfig.h: Enable Method 2 Canary Protection
#define configCHECK_FOR_STACK_OVERFLOW  2

// Invoked immediately by kernel when stack canary 0xA5 bytes are corrupted!
void vApplicationStackOverflowHook(TaskHandle_t xTask, char *pcTaskName) {
    // 1. Disable interrupts and enter safe hardware state (shut off motors/heaters!)
    taskDISABLE_INTERRUPTS();
    SafeShutdownActuators();

    // 2. Log culprit task name to persistent backup RAM or fault LED
    RecordFaultTaskName(pcTaskName);

    // 3. Halt for debugger inspection or trigger watchdog reset
    for (;;);
}`,
        simulationSpec: [
          {
            title: '1. Stack Canary Zone Planted at Base',
            description: 'Last 16 bytes at pxStack[0..15] hold untouched 0xA5A5A5A5 guard bytes.',
            highlightCode: '#define configCHECK_FOR_STACK_OVERFLOW 2',
            stateSummary: 'Canary [pxStack..pxStack+15]: 0xA5A5A5A5 (Intact)'
          },
          {
            title: '2. Deep Recursion Clobbers Guard Bytes',
            description: 'Accidental unbounded recursion grows stack downward, overwriting pxStack[0..15] with return addresses.',
            highlightCode: 'recursive_parse() // Overwrites 0xA5 canary!',
            stateSummary: 'Canary Bytes: 0x08001A4C (CORRUPTED!) | SP Returns'
          },
          {
            title: '3. Next Context Switch Audits Canary',
            description: 'Before switching tasks, vTaskSwitchContext() checks the 16 canary bytes via memcmp() and detects mismatch.',
            highlightCode: 'taskCHECK_FOR_STACK_OVERFLOW()',
            stateSummary: 'Method 1 Missed It (SP back inside), Method 2 CAUGHT IT!'
          },
          {
            title: '4. Overflow Hook Halts Safely',
            description: 'Kernel calls vApplicationStackOverflowHook(xTask, "ParserTask") so actuators shut down safely.',
            highlightCode: 'vApplicationStackOverflowHook(xTask, pcTaskName);',
            stateSummary: 'Culprit Identified: "ParserTask" | Safe Shutdown Active'
          }
        ],
        quiz: [
          {
            question: 'Why is configCHECK_FOR_STACK_OVERFLOW = 2 more reliable at catching overflows than Method 1?',
            options: [
              'Method 2 checks 16 guard bytes (0xA5) at the stack limit, catching overflows even if the stack pointer returned inside bounds before the context switch.',
              'Method 2 automatically doubles the task stack size at runtime.',
              'Method 2 stops functions from calling each other.',
              'Method 1 only works on the Idle Task.'
            ],
            correctIndex: 0,
            explanation: 'Method 1 only tests the Stack Pointer at context-switch time; Method 2 verifies the 0xA5 canary bytes were never touched at any point.'
          },
          {
            question: 'What should you do inside vApplicationStackOverflowHook() in production firmware?',
            options: [
              'Put actuators into a fail-safe state, record the offending pcTaskName for diagnostics, and halt or trigger a controlled reset.',
              'Call vTaskDelay(1000) and continue normal operation.',
              'Create a new task to replace it.',
              'Ignore the callback and return.'
            ],
            correctIndex: 0,
            explanation: 'Once a stack has overflowed, kernel memory may already be corrupted; safe actuator shutdown and fault logging/reset is mandatory.'
          },
          {
            question: 'When does FreeRTOS execute the software stack overflow check?',
            options: [
              'During vTaskSwitchContext() whenever a task is being switched out.',
              'On every single CPU assembly instruction.',
              'Only once during main().',
              'Only when the user calls vTaskDelete().'
            ],
            correctIndex: 0,
            explanation: 'Checking at context switch keeps runtime overhead minimal while catching overflows promptly.'
          }
        ]
      }
    ]
  },
  {
    id: 'power_trace_smp',
    number: 10,
    name: 'Low Power, Trace Diagnostics & Multicore RTOS',
    summary: 'Tickless Idle sleep modes, runtime CPU profiling stats, and AMP vs. SMP dual-core RTOS architectures.',
    topics: [
      {
        id: 'power_trace_smp_t1',
        name: 'Tickless Idle Mode for Ultra-Low-Power MCUs',
        desc: 'Suppressing periodic 1 kHz SysTick wakeups during long idle periods to achieve microamp battery standby.',
        theory: `### Why Regular 1 kHz SysTick Hurts Battery Life
With a 1000 Hz tick, even if your IoT sensor only wakes every 10 seconds, the CPU wakes up **10,000 times unnecessarily** just to increment \`xTickCount\` and go back to sleep! That ruins deep-sleep battery longevity (STOP / Deep Sleep modes require 10–50 µs oscillator startup).

#### How Tickless Idle (\`configUSE_TICKLESS_IDLE = 1\`) Works
1. When the Idle Task runs and sees **zero** other Ready tasks, it queries the kernel for \`xExpectedIdleTime\` (how many ticks until the **earliest** blocked task or software timer wakes up, say 4,500 ms).
2. If \`xExpectedIdleTime >= configEXPECTED_IDLE_TIME_BEFORE_SLEEP\`:
   - Kernel suspends the scheduler and **stops SysTick**.
   - Programs a single low-power hardware timer (e.g., STM32 LPTIM or RTC Wakeup) to fire 4,500 ms later.
   - Enters deep sleep (\`STOP2\` mode -> **~2 µA** draw!).
3. When the LPTIM or external GPIO button wakes the MCU, \`vTaskStepTick(ulCompletedTicks)\` fast-forwards \`xTickCount\` by the exact elapsed sleep duration so all RTOS delays remain synchronized!`,
        code: `// FreeRTOSConfig.h: Enable built-in Cortex-M Tickless Idle
#define configUSE_TICKLESS_IDLE                 1
#define configEXPECTED_IDLE_TIME_BEFORE_SLEEP   5 // Sleep if idle >= 5 ticks

// Optional hooks to switch from SysTick Sleep to ultra-low-power STM32 STOP2
void PreSleepProcessing(uint32_t *ulExpectedIdleTime) {
    // Shut down unused high-speed clocks (PLL, ADC) before WFI
    DisableHighSpeedPeripherals();
}

void PostSleepProcessing(uint32_t *ulExpectedIdleTime) {
    // Restore 80 MHz PLL upon wakeup so tasks run at full speed
    RestoreSystemClock80MHz();
}`,
        simulationSpec: [
          {
            title: '1. Query Next Scheduled Task Wakeup',
            description: 'All tasks blocked; earliest task wake is 4500 ticks away. xExpectedIdleTime = 4500 >= threshold (5).',
            highlightCode: 'xExpectedIdleTime = prvGetExpectedIdleTime(); // 4500',
            stateSummary: 'Next Wake: +4500 ms | Tickless Eligible: YES'
          },
          {
            title: '2. Stop Periodic 1 ms SysTick & Arm Wakeup Timer',
            description: 'Kernel halts SysTick, programs LPTIM for 4500 ms, and invokes PreSleepProcessing() to gate clocks.',
            highlightCode: 'PreSleepProcessing(&ulExpectedIdleTime); __WFI();',
            stateSummary: 'SysTick: OFF | MCU Mode: STOP2 Deep Sleep (~2 uA)'
          },
          {
            title: '3. External Button Interrupt Wakes MCU Early at 1820 ms',
            description: 'User presses button after 1820 ms; CPU exits STOP2 and PostSleepProcessing() restores 80 MHz PLL.',
            highlightCode: 'PostSleepProcessing(&ulExpectedIdleTime);',
            stateSummary: 'Actual Sleep Duration: 1820 ms | Wakeup Trigger: EXTI Button'
          },
          {
            title: '4. Fast-Forward Kernel Tick Count',
            description: 'vTaskStepTick(1820) advances xTickCount cleanly by 1820 ticks so all remaining timers stay accurate.',
            highlightCode: 'vTaskStepTick(ulCompleteTickPeriods);',
            stateSummary: 'xTickCount Synced (+1820) | Button Task Running!'
          }
        ],
        quiz: [
          {
            question: 'What problem does FreeRTOS Tickless Idle Mode solve?',
            options: [
              'It eliminates unnecessary 1 ms SysTick wakeups during long idle gaps, allowing the MCU to enter deep microamp sleep.',
              'It increases the CPU clock speed during delays.',
              'It removes the Idle Task completely.',
              'It disables all external GPIO interrupts.'
            ],
            correctIndex: 0,
            explanation: 'Tickless idle replaces periodic 1 ms wakeups with a single scheduled wakeup at the next real task/timer deadline.'
          },
          {
            question: 'After waking from a 3,000 ms tickless sleep, how does FreeRTOS ensure vTaskDelay() deadlines remain accurate?',
            options: [
              'It measures the actual elapsed sleep time from the low-power timer and calls vTaskStepTick() to advance xTickCount.',
              'It resets xTickCount back to zero.',
              'It runs the SysTick handler 3,000 times in a tight loop.',
              'Delays do not work with tickless idle.'
            ],
            correctIndex: 0,
            explanation: 'vTaskStepTick() jumps the kernel tick counter forward by the exact number of ticks spent asleep.'
          },
          {
            question: 'What happens if an external GPIO interrupt wakes the MCU halfway through a planned 5,000 ms tickless sleep?',
            options: [
              'The kernel calculates the partial time actually slept (e.g. 2,100 ms), steps xTickCount by that partial amount, and immediately dispatches the woken task.',
              'The MCU ignores the GPIO interrupt until 5,000 ms finishes.',
              'xTickCount jumps forward the full 5,000 ms anyway.',
              'The system reboots.'
            ],
            correctIndex: 0,
            explanation: 'The tickless port reads the timer counter on exit to compute exact elapsed sleep duration even on early external wakeups.'
          }
        ]
      },
      {
        id: 'power_trace_smp_t2',
        name: 'Runtime Trace Diagnostics & CPU Load Profiling',
        desc: 'Generating per-task CPU percentages with vTaskGetRunTimeStats() and hardware-assisted trace hooks.',
        theory: `### Measuring Per-Task CPU Load & Trace Hooks
In production embedded systems, you need quantitative visibility into **which task consumes how much CPU time**—not guesswork.

#### How \`vTaskGetRunTimeStats()\` Works
Enable \`configGENERATE_RUN_TIME_STATS = 1\`:
1. Configure a high-resolution hardware timer running **10× to 100× faster than SysTick** (e.g., 100 kHz = 10 µs resolution, or ARM \`DWT->CYCCNT\`).
2. On **every context switch**, the kernel timestamps \`ulNow - ulTaskSwitchedInTime\` and accumulates that delta into the outgoing task's \`ulRunTimeCounter\` inside its TCB!
3. Calling \`vTaskGetRunTimeStats(pcBuffer)\` prints an exact table of ticks and \`%\` CPU utilization per task (including \`IDLE\`).

#### Trace Recorder Hooks (Segger SystemView / Percepio Tracealyzer)
FreeRTOS includes dozens of zero-cost-when-unused macros like \`traceTASK_SWITCHED_IN()\`, \`traceQUEUE_SEND()\`, and \`traceMALLOC()\`. Trace tools hook these macros to stream live microsecond timelines over SWD/RTT without stopping the CPU!`,
        code: `// FreeRTOSConfig.h: Configure 100 kHz Run-Time Stats Timer
#define configGENERATE_RUN_TIME_STATS   1
#define configUSE_STATS_FORMATTING_FUNCTIONS 1
#define portCONFIGURE_TIMER_FOR_RUN_TIME_STATS()  ConfigureTim5At100kHz()
#define portGET_RUN_TIME_COUNTER_VALUE()          ( TIM5->CNT )

void vPrintCpuReportTask(void *pvParams) {
    char cStatsBuf[512];
    for (;;) {
        // Formats task name, absolute runtime ticks, and % CPU share
        vTaskGetRunTimeStats(cStatsBuf);
        UartPrint(cStatsBuf);
        vTaskDelay(pdMS_TO_TICKS(5000));
    }
}`,
        simulationSpec: [
          {
            title: '1. Configure 10 µs High-Resolution Timer',
            description: 'TIM5 starts counting at 100 kHz (100× finer than 1 ms SysTick) to capture sub-millisecond task slices.',
            highlightCode: 'portCONFIGURE_TIMER_FOR_RUN_TIME_STATS()',
            stateSummary: 'TIM5 Rate: 100 kHz (10 us/tick) | Stats: Enabled'
          },
          {
            title: '2. Accumulate Delta on Every Context Switch',
            description: 'When SensorTask switches out, kernel adds (TIM5->CNT - ulTaskSwitchedInTime) to SensorTask TCB->ulRunTimeCounter.',
            highlightCode: 'pxCurrentTCB->ulRunTimeCounter += (ulTotalRunTime - ulTaskSwitchedInTime);',
            stateSummary: 'SensorTask CPU: +340 us | Idle CPU: Tracked'
          },
          {
            title: '3. Trace Macros Emit Timeline Events',
            description: 'traceTASK_SWITCHED_IN() logs microsecond timestamp to SEGGER RTT ring buffer for visual timeline analysis.',
            highlightCode: 'traceTASK_SWITCHED_IN()',
            stateSummary: 'RTT Stream Active | Zero CPU Halt Needed'
          },
          {
            title: '4. Print Per-Task CPU Table',
            description: 'vTaskGetRunTimeStats() outputs Task1: 12%, Comms: 8%, IDLE: 80% -> confirms healthy real-time headroom.',
            highlightCode: 'vTaskGetRunTimeStats(cStatsBuf);',
            stateSummary: 'IDLE: 80% | Total CPU Load: 20% (Nominal)'
          }
        ],
        quiz: [
          {
            question: 'Why must the timer used for portGET_RUN_TIME_COUNTER_VALUE() run at least 10× faster than the RTOS tick rate?',
            options: [
              'So tasks that run for fractions of a millisecond before blocking or yielding are measured accurately instead of rounding to 0.',
              'Because slower timers cause SysTick to drift.',
              'To double the speed of UART transmissions.',
              'Because TIM5 cannot count below 100 kHz.'
            ],
            correctIndex: 0,
            explanation: 'Many RTOS tasks run for 50–300 µs and block before a 1 ms tick completes; a 10–100 µs counter captures accurate execution slices.'
          },
          {
            question: 'What does an IDLE task percentage of 85% in vTaskGetRunTimeStats() indicate?',
            options: [
              'The CPU is only 15% loaded with application work and has 85% spare headroom.',
              'The Idle Task has a memory leak and is starving the system.',
              'The system is 85% overloaded.',
              '85% of tasks have crashed.'
            ],
            correctIndex: 0,
            explanation: 'The Idle Task runs strictly when no application task is ready, so high IDLE % indicates abundant free CPU margin.'
          },
          {
            question: 'How do tools like Segger SystemView capture RTOS context switches and queue events?',
            options: [
              'By implementing FreeRTOS trace hook macros (e.g., traceTASK_SWITCHED_IN) that stream lightweight timestamps over SWD/RTT.',
              'By inserting 10 ms printf() delays inside every task.',
              'By recompiling the ARM Cortex-M silicon.',
              'By disabling all interrupts.'
            ],
            correctIndex: 0,
            explanation: 'FreeRTOS trace macros compile directly into kernel transition points with minimal cycle overhead.'
          }
        ]
      },
      {
        id: 'power_trace_smp_t3',
        name: 'Multicore RTOS: AMP vs. SMP & Core Affinity',
        desc: 'Orchestrating dual-core microcontrollers (ESP32, RP2040) using Asymmetric vs. Symmetric Multiprocessing.',
        theory: `### Dual-Core & Multicore RTOS Architectures
Modern embedded chips like the **ESP32** (dual Xtensa/RISC-V), **RP2040** (dual Cortex-M0+), and **STM32H7** (Cortex-M7 + M4) feature multiple cores. An RTOS runs across them in one of two architectures:

#### 1. AMP (Asymmetric Multiprocessing)
* Each core runs its **own independent OS instance** (e.g., Linux or FreeRTOS on Core 0, bare-metal or separate FreeRTOS on Core 1).
* **Communication**: Cores talk explicitly via shared-memory **Message Buffers** + hardware inter-core interrupts/doorbells (such as RP2040 FIFO or STM32 HSEM).
* **Pros**: Complete fault & timing isolation (Core 0 network stack cannot disturb Core 1 motor control).

#### 2. SMP (Symmetric Multiprocessing)
* **One single RTOS kernel** manages a unified Ready List across all cores (\`configNUMBER_OF_CORES = 2\`).
* **Automatic Load Balancing**: The two highest-priority Ready tasks run simultaneously on Core 0 and Core 1!
* **Core Affinity (\`vTaskCoreAffinitySet\`)**: Pin a hardware-specific task (like ISR handling or FPU DSP) to Core 1 while letting general tasks float freely across either core.
* **Spinlocks Required**: Because two cores can enter kernel/shared data *simultaneously*, \`taskENTER_CRITICAL()\` uses hardware **spinlocks** in addition to masking local core interrupts!`,
        code: `#include "FreeRTOS.h"
#include "task.h"

// FreeRTOS SMP (e.g. RP2040 / ESP32 with configUSE_CORE_AFFINITY = 1)
void launch_smp_multicore_tasks(void) {
    TaskHandle_t xMotorHandle = NULL;
    TaskHandle_t xWifiHandle  = NULL;

    xTaskCreate(vMotorControlTask, "Motor", 512, NULL, 5, &xMotorHandle);
    xTaskCreate(vWifiStackTask,    "WiFi",  1024, NULL, 3, &xWifiHandle);

    // Pin deterministic motor loop strictly to Core 1 (bitmask 0x02)
    vTaskCoreAffinitySet(xMotorHandle, (1 << 1));

    // Allow Wi-Fi stack to run on Core 0 only (bitmask 0x01)
    vTaskCoreAffinitySet(xWifiHandle, (1 << 0));
}`,
        simulationSpec: [
          {
            title: '1. Single SMP Kernel Boots Both Cores',
            description: 'Core 0 initializes unified ReadyLists; Core 1 starts and enters SMP scheduler idle loop.',
            highlightCode: 'configNUMBER_OF_CORES = 2',
            stateSummary: 'Core 0: Running Scheduler | Core 1: Running Scheduler'
          },
          {
            title: '2. Core Affinity Pins Motor to Core 1',
            description: 'vTaskCoreAffinitySet(xMotorHandle, 0b10) restricts MotorControlTask strictly to physical Core 1.',
            highlightCode: 'vTaskCoreAffinitySet(xMotorHandle, (1 << 1));',
            stateSummary: 'Core 1: MotorTask (Pinned) | Core 0: WiFiTask (Pinned)'
          },
          {
            title: '3. Parallel Dual-Core Execution',
            description: 'Both tasks execute simultaneously on separate silicon pipelines with zero single-core preemption conflict.',
            highlightCode: '// Core 0: WiFi | Core 1: Motor Control',
            stateSummary: 'Parallelism: 2 Active Running Tasks Simultaneously'
          },
          {
            title: '4. Cross-Core Spinlock Synchronization',
            description: 'When Core 0 sends a command to Core 1 queue, hardware spinlock serializes queue list update across cores.',
            highlightCode: 'portGET_TASK_LOCK() / portRELEASE_TASK_LOCK()',
            stateSummary: 'Cross-Core Race Protection: Hardware Spinlock Verified'
          }
        ],
        quiz: [
          {
            question: 'What is the fundamental difference between AMP (Asymmetric) and SMP (Symmetric) Multiprocessing in RTOS?',
            options: [
              'AMP runs separate independent OS instances per core communicating via IPC; SMP uses one single kernel scheduling tasks across all cores.',
              'AMP requires 8 cores minimum; SMP only works on 1 core.',
              'SMP disables all hardware interrupts.',
              'AMP forces every task to run on Core 0.'
            ],
            correctIndex: 0,
            explanation: 'AMP isolates separate firmware images per core, whereas SMP shares one unified kernel scheduler across multiple symmetric cores.'
          },
          {
            question: 'Why does FreeRTOS SMP require hardware spinlocks inside taskENTER_CRITICAL(), whereas single-core FreeRTOS only masks interrupts?',
            options: [
              'Masking interrupts on Core 0 does not stop Core 1 from accessing the same kernel Ready List or shared variable at the exact same instant.',
              'Spinlocks make the CPU run at twice the clock speed.',
              'Because Cortex-M0+ lacks a SysTick timer.',
              'Spinlocks replace the need for task stacks.'
            ],
            correctIndex: 0,
            explanation: 'True simultaneous execution on two cores means disabling local IRQs is insufficient; a cross-core spinlock is needed for mutual exclusion.'
          },
          {
            question: 'What does vTaskCoreAffinitySet(xTask, (1 << 1)) accomplish in FreeRTOS SMP?',
            options: [
              'Restricts that task to run exclusively on Core 1 (helpful for keeping cache hot or binding to Core 1 peripherals/IRQs).',
              'Deletes the task on Core 0.',
              'Doubles the task’s priority.',
              'Converts SMP mode into AMP mode at runtime.'
            ],
            correctIndex: 0,
            explanation: 'Core affinity masks control which physical cores the SMP scheduler is allowed to dispatch a given task onto.'
          }
        ]
      }
    ]
  }
];
