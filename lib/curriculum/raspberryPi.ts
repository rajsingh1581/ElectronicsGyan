import { CurriculumChapter } from './types';

export const RASPBERRY_PI_CURRICULUM: CurriculumChapter[] = [
  {
    id: 'rpi_linux_setup',
    number: 1,
    name: 'Raspberry Pi OS & Linux Hardware Access',
    summary: 'Headless SSH provisioning, modern Linux libgpiod character devices, and 3.3V electrical safety.',
    topics: [
      {
        id: 'rpi_linux_t1',
        name: 'Headless Provisioning, SSH Keys & systemd Services',
        desc: 'Configuring Raspberry Pi OS without a monitor and auto-starting Python/C daemons reliably on boot.',
        theory: `### Headless Deployment & Production Daemon Management
In embedded Linux projects, your Raspberry Pi runs inside an enclosure with no keyboard or HDMI monitor. **Headless setup** pre-provisions Wi-Fi credentials, SSH public-key authentication, and hostname mDNS (\`raspberrypi.local\`) directly onto the boot partition via Raspberry Pi Imager.

#### Running Embedded Scripts Reliably with \`systemd\`
Putting scripts inside \`rc.local\` or \`crontab @reboot\` fails silently when network interfaces aren't ready yet or when a script crashes. **\`systemd\`** is the proper Linux service supervisor:
* \`After=network-online.target\` guarantees TCP/MQTT servers are reachable before launch.
* \`Restart=always\` + \`RestartSec=3\` automatically recovers from transient sensor/USB disconnects.
* Logs stream cleanly into \`journalctl -u telemetry.service -f\`.`,
        code: `# /etc/systemd/system/telemetry.service
# Install: sudo systemctl enable --now telemetry.service

[Unit]
Description=Electronics Gyan Sensor Telemetry Daemon
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=pi
WorkingDirectory=/home/pi/telemetry
ExecStart=/home/pi/telemetry/.venv/bin/python -u sensor_agent.py
Restart=always
RestartSec=3
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target`,
        simulationSpec: [
          {
            title: '1. Bootloader & Linux Kernel Init',
            description: 'Raspberry Pi GPU firmware loads Linux kernel, Device Tree overlays (.dtbo), and mounts ext4 rootfs.',
            highlightCode: 'systemd PID 1 starts boot targets',
            stateSummary: 'Kernel: Linux 6.x | Network: Waiting | GPIO: Unclaimed'
          },
          {
            title: '2. Network Target Reached',
            description: 'systemd waits for network-online.target before starting telemetry.service so MQTT/HTTP never fail at boot.',
            highlightCode: 'After=network-online.target',
            stateSummary: 'IPv4 Lease: 192.168.1.42 | SSH: Port 22 Active'
          },
          {
            title: '3. Virtualenv Python Daemon Launched',
            description: 'systemd spawns sensor_agent.py with unbuffered stdout (-u) piped directly to systemd journald.',
            highlightCode: 'ExecStart=.../python -u sensor_agent.py',
            stateSummary: 'PID: 1048 | Status: active (running)'
          },
          {
            title: '4. Automatic Crash Supervision',
            description: 'If sensor_agent.py exits non-zero, systemd waits RestartSec=3 and respawns cleanly without rebooting.',
            highlightCode: 'Restart=always / RestartSec=3',
            stateSummary: 'Uptime Guard: Active | Logs: journalctl -u telemetry'
          }
        ],
        quiz: [
          {
            question: 'Why is systemd preferred over crontab @reboot for production Raspberry Pi sensor daemons?',
            options: [
              'systemd enforces dependency ordering (like waiting for network-online.target), restarts crashed scripts automatically, and captures logs in journalctl.',
              'crontab cannot execute Python files.',
              'systemd makes the ARM CPU run twice as fast.',
              'crontab only runs once per month.'
            ],
            correctIndex: 0,
            explanation: 'systemd provides startup ordering, automatic crash restarts, and unified logging that cron lacks.'
          },
          {
            question: 'Why should Python scripts run with the -u flag inside a systemd service?',
            options: [
              'It forces unbuffered stdout/stderr so print() logs appear immediately in journalctl instead of sitting in a 4 KB buffer.',
              'It runs Python with root permissions.',
              'It upgrades Python packages automatically.',
              'It enables USB 3.0 speeds.'
            ],
            correctIndex: 0,
            explanation: 'Non-TTY stdout in Python is block-buffered by default; -u flushes logs line-by-line to journald.'
          },
          {
            question: 'Which command streams live logs from a systemd unit named telemetry.service?',
            options: [
              'journalctl -u telemetry.service -f',
              'ls /dev/telemetry',
              'sudo apt update',
              'gpio readall'
            ],
            correctIndex: 0,
            explanation: 'journalctl -u <unit> -f follows real-time stdout and stderr messages captured by systemd.'
          }
        ]
      },
      {
        id: 'rpi_linux_t2',
        name: 'Modern Linux GPIO with libgpiod & gpiozero',
        desc: 'Replacing deprecated sysfs /sys/class/gpio with the kernel character device /dev/gpiochip0 and 3.3V safety.',
        theory: `### From Legacy sysfs to \`/dev/gpiochipN\` (\`libgpiod\`)
Old tutorials wrote strings into \`/sys/class/gpio/export\`, which was **removed from modern Linux kernels** (including Raspberry Pi 5 / RP1 silicon) due to race conditions and lack of atomic multi-pin updates.

#### The Modern Kernel Character Device Model
* Physical GPIO controllers appear as \`/dev/gpiochip0\` (or \`/dev/gpiochip4\` on Pi 5).
* \`libgpiod\` (\`gpiod\` Python bindings or \`gpioset\`/\`gpioget\` CLI) acquires exclusive line handles, supports **hardware edge event timestamps** via \`poll()/epoll()\`, and releases pins automatically if your process exits!
* **Electrical Limit Warning**: Raspberry Pi GPIO pins are **strictly 3.3V logic (NOT 5V tolerant)** and rated for ~16 mA max per pin. Connecting a 5V sensor directly to a Pi GPIO will permanently damage the SoC!`,
        code: `# Modern Linux GPIO using Python gpiod (libgpiod v2 / Pi 4 & Pi 5 compatible)
import time
import gpiod
from gpiod.line import Direction, Value

CHIP = "/dev/gpiochip0"
LED_LINE = 17  # BCM GPIO 17 (Physical Pin 11)

with gpiod.request_lines(
    CHIP,
    consumer="egyan-led-blink",
    config={
        LED_LINE: gpiod.LineSettings(direction=Direction.OUTPUT, output_value=Value.INACTIVE)
    },
) as request:
    for cycle in range(5):
        request.set_value(LED_LINE, Value.ACTIVE)
        time.sleep(0.25)
        request.set_value(LED_LINE, Value.INACTIVE)
        time.sleep(0.25)`,
        simulationSpec: [
          {
            title: '1. Open /dev/gpiochip0 Character Device',
            description: 'gpiod.request_lines() issues an ioctl() to the Linux kernel GPIO subsystem claiming BCM line 17.',
            highlightCode: 'gpiod.request_lines("/dev/gpiochip0", ...)',
            stateSummary: 'Consumer: egyan-led-blink | Exclusive Line Lock: GPIO17'
          },
          {
            title: '2. Drive Output Logic High (3.3V)',
            description: 'request.set_value(17, Value.ACTIVE) sets BCM17 output driver to 3.3V via kernel descriptor.',
            highlightCode: 'request.set_value(LED_LINE, Value.ACTIVE)',
            stateSummary: 'GPIO17 Voltage: 3.30 V | Current: ~8 mA (LED ON)'
          },
          {
            title: '3. Drive Output Logic Low (0V)',
            description: 'After 250 ms sleep, line returns cleanly to 0V.',
            highlightCode: 'request.set_value(LED_LINE, Value.INACTIVE)',
            stateSummary: 'GPIO17 Voltage: 0.00 V | LED OFF'
          },
          {
            title: '4. Context Exit Releases Pin Automatically',
            description: 'Exiting the with-block closes the file descriptor, freeing GPIO17 even if an exception occurred.',
            highlightCode: '// __exit__ closes /dev/gpiochip0 line fd',
            stateSummary: 'GPIO17: Released cleanly | Zero Orphan Locks'
          }
        ],
        quiz: [
          {
            question: 'What happens electrically if you feed a 5V digital signal directly into a Raspberry Pi GPIO input pin without a level shifter?',
            options: [
              'It exceeds the 3.3V I/O rail rating and can permanently destroy the SoC pin or entire board.',
              'The Pi automatically steps it down to 3.3V safely.',
              'It doubles the SPI bus clock speed.',
              'Nothing happens; Raspberry Pi pins are 5V tolerant.'
            ],
            correctIndex: 0,
            explanation: 'Raspberry Pi GPIOs lack 5V-tolerant protection diodes and operate strictly at 3.3V CMOS levels.'
          },
          {
            question: 'Why did Linux replace /sys/class/gpio with /dev/gpiochipN and libgpiod?',
            options: [
              'sysfs lacked atomic multi-line control, left pins locked after crashes, and suffered slow string-parsing overhead.',
              'sysfs only worked on USB keyboards.',
              'libgpiod increases GPIO voltage from 3.3V to 12V.',
              'sysfs could not control GPIO 17.'
            ],
            correctIndex: 0,
            explanation: 'Character device descriptors automatically release lines on process exit and support atomic multi-pin reads/writes and kernel timestamps.'
          },
          {
            question: 'What is the maximum safe continuous current draw recommended from a single Raspberry Pi GPIO output pin?',
            options: [
              'Up to ~16 mA per pin (use a transistor/MOSFET for motors or relays).',
              '500 mA.',
              '2 Amps.',
              '10 Amps.'
            ],
            correctIndex: 0,
            explanation: 'GPIO pins are logic signals (~16 mA max); inductive loads or high-current LEDs require external drivers.'
          }
        ]
      },
      {
        id: 'rpi_linux_t3',
        name: 'Linux I2C (smbus2) & SPI (spidev) Sensor Buses',
        desc: 'Communicating with BME280/MPU6050 I2C sensors and high-speed SPI ADCs via Linux kernel device nodes.',
        theory: `### Kernel-Managed Serial Buses on Raspberry Pi
Enabling I2C and SPI via \`raspi-config\` loads kernel bus drivers that expose \`/dev/i2c-1\` and \`/dev/spidev0.0\` directly to user-space Python or C programs.

#### I2C (\`smbus2\`) vs. SPI (\`spidev\`)
* **I2C (\`/dev/i2c-1\`)**: 2 wires (\`SDA\`, \`SCL\`) + 1.8 kΩ on-board pull-ups to 3.3V. Uses **7-bit addresses** (e.g., \`0x76\` for BME280, verified via \`i2cdetect -y 1\`). Standard speeds: 100 kHz / 400 kHz.
* **SPI (\`/dev/spidev0.0\`)**: 4 wires (\`MOSI\`, \`MISO\`, \`SCLK\`, \`CE0/CE1\`), full-duplex push-pull signaling up to **10–50 MHz**. Best for TFT displays, high-speed ADCs (MCP3008), and SD cards.`,
        code: `# Reading a 12-bit MCP3202 ADC over Linux SPI (/dev/spidev0.0)
import spidev

spi = spidev.SpiDev()
spi.open(0, 0)             # Bus 0, Chip Enable CE0
spi.max_speed_hz = 1000000 # 1 MHz SPI clock
spi.mode = 0b00            # CPOL=0, CPHA=0

def read_adc_channel(ch: int) -> int:
    # Start bit (1), Single-ended + channel select, dummy byte
    cmd = [0x01, (0x80 | (ch << 6)), 0x00]
    rx = spi.xfer2(cmd) # Full-duplex simultaneous TX/RX
    raw_12bit = ((rx[1] & 0x0F) << 8) | rx[2]
    return raw_12bit

print(f"ADC Ch0 Raw: {read_adc_channel(0)}")
spi.close()`,
        simulationSpec: [
          {
            title: '1. Open Kernel SPI Device Node',
            description: 'spi.open(0, 0) attaches to /dev/spidev0.0 at 1 MHz, Mode 0 (clock idle low, sample rising edge).',
            highlightCode: 'spi.open(0, 0); spi.max_speed_hz = 1000000;',
            stateSummary: 'Device: /dev/spidev0.0 | SCLK: 1 MHz | CS: CE0'
          },
          {
            title: '2. Assert Chip Select & Clock Out Command',
            description: 'Kernel asserts CE0 LOW and clocks 3 bytes out on MOSI while simultaneously sampling 3 bytes on MISO.',
            highlightCode: 'rx = spi.xfer2([0x01, 0x80, 0x00])',
            stateSummary: 'MOSI: 0x01 0x80 0x00 | Full-Duplex Transfer Active'
          },
          {
            title: '3. Bit-Mask 12-Bit ADC Result',
            description: 'Lower 4 bits of rx[1] combine with all 8 bits of rx[2] to reconstruct the 0..4095 ADC count.',
            highlightCode: '((rx[1] & 0x0F) << 8) | rx[2]',
            stateSummary: 'Parsed Value: 2480 / 4095 (~2.00 V)'
          },
          {
            title: '4. Deassert CE0 & Release Bus',
            description: 'CE0 returns HIGH after xfer2() finishes, freeing SPI0 for other devices on CE1.',
            highlightCode: 'spi.close()',
            stateSummary: 'CE0: HIGH | /dev/spidev0.0 Closed Cleanly'
          }
        ],
        quiz: [
          {
            question: 'Which Linux shell command scans all 7-bit addresses on Raspberry Pi I2C bus 1 to verify sensor wiring?',
            options: [
              'i2cdetect -y 1',
              'lsusb -v',
              'spidev_test -D',
              'ping 127.0.0.1'
            ],
            correctIndex: 0,
            explanation: 'i2cdetect -y 1 probes valid 7-bit I2C addresses on /dev/i2c-1 and prints a grid of responding devices.'
          },
          {
            question: 'What does spi.xfer2() do differently from separate write/read calls?',
            options: [
              'It keeps Chip Select (CS) asserted continuously across the entire multi-byte full-duplex exchange.',
              'It disables the SPI clock between bytes.',
              'It converts SPI into I2C.',
              'It transmits over Wi-Fi.'
            ],
            correctIndex: 0,
            explanation: 'SPI devices require CS to stay LOW throughout the full command + response frame; xfer2() guarantees unbroken CS framing.'
          },
          {
            question: 'Why are pull-up resistors required on I2C SDA and SCL lines, while SPI lines do not require them?',
            options: [
              'I2C uses open-drain drivers that can only pull lines LOW, relying on pull-ups to return HIGH; SPI uses push-pull drivers.',
              'I2C runs at 100 MHz.',
              'SPI uses 12V logic.',
              'I2C has 4 wires.'
            ],
            correctIndex: 0,
            explanation: 'Open-drain I2C drivers prevent bus contention during multi-master/ACK cycles, requiring passive pull-up resistors.'
          }
        ]
      }
    ]
  },
  {
    id: 'pico_rp2040',
    number: 2,
    name: 'Raspberry Pi Pico & RP2040 C/C++ SDK',
    summary: 'RP2040 dual Cortex-M0+ memory map, CMake SDK builds, hardware PWM/ADC, and dual-core FIFO mailboxes.',
    topics: [
      {
        id: 'pico_rp2040_t1',
        name: 'RP2040 Dual Cortex-M0+ Architecture & CMake SDK',
        desc: 'Understanding Execute-In-Place (XIP) QSPI flash, 264 KB SRAM banks, and building Pico C/C++ UF2 binaries.',
        theory: `### Inside the RP2040 Microcontroller
Unlike a Linux Raspberry Pi SBC, the **Raspberry Pi Pico** runs bare-metal C/C++ or MicroPython on the custom **RP2040** chip:
* **Dual ARM Cortex-M0+ cores** running at **133 MHz**.
* **264 KB Multi-Bank SRAM** organized into 6 striped banks so Core 0, Core 1, and DMA can access separate banks in parallel with **zero bus stalls**.
* **No Internal Flash**: Code lives on an external 2 MB QSPI Flash chip mapped via an **XIP (Execute-In-Place) 16 KB cache**.
* **USB UF2 Bootloader**: Holding \`BOOTSEL\` during power-on mounts the Pico as a USB drive (\`RPI-RP2\`); dragging a \`.uf2\` file flashes it in 1 second with no external programmer needed!`,
        code: `// CMakeLists.txt + main.c minimal RP2040 C SDK firmware
#include <stdio.h>
#include "pico/stdlib.h"

int main() {
    // Initializes USB CDC virtual serial / UART stdio automatically
    stdio_init_all();

    const uint LED_PIN = PICO_DEFAULT_LED_PIN; // GPIO 25
    gpio_init(LED_PIN);
    gpio_set_dir(LED_PIN, GPIO_OUT);

    while (true) {
        gpio_put(LED_PIN, 1);
        printf("RP2040 Heartbeat: LED HIGH\\n");
        sleep_ms(500);

        gpio_put(LED_PIN, 0);
        sleep_ms(500);
    }
}`,
        simulationSpec: [
          {
            title: '1. Boot2 Loads & Enables XIP Flash Cache',
            description: 'RP2040 internal boot ROM runs 256-byte boot2 stage to configure QSPI flash at 66 MHz and map 0x10000000.',
            highlightCode: 'XIP Cache @ 0x10000000 (16 KB)',
            stateSummary: 'Core 0 Clock: 125/133 MHz | SRAM: 264 KB Ready'
          },
          {
            title: '2. Initialize USB CDC & SIO GPIO Hardware',
            description: 'stdio_init_all() sets up USB serial; gpio_init(25) connects GPIO25 to Single-Cycle I/O (SIO) block.',
            highlightCode: 'gpio_init(LED_PIN); gpio_set_dir(LED_PIN, GPIO_OUT);',
            stateSummary: 'GPIO25: SIO Output | USB Serial: Mounted'
          },
          {
            title: '3. Single-Cycle SIO Pin Toggle',
            description: 'gpio_put(25, 1) writes SIO->GPIO_OUT_SET atomic register in exactly 1 CPU clock cycle!',
            highlightCode: 'gpio_put(LED_PIN, 1);',
            stateSummary: 'SIO Write Latency: 1 cycle (7.5 ns) | LED: ON'
          },
          {
            title: '4. Low-Power Sleep Between Heartbeats',
            description: 'sleep_ms(500) enters __wfe() low-power wait using RP2040 1 µs hardware timer alarm.',
            highlightCode: 'sleep_ms(500);',
            stateSummary: 'Hardware Timer Alarm: +500,000 us | CPU Waiting Efficiently'
          }
        ],
        quiz: [
          {
            question: 'How does the RP2040 execute program instructions when the silicon chip itself contains zero internal Flash memory?',
            options: [
              'Through an Execute-In-Place (XIP) controller with a 16 KB cache reading from external QSPI Flash.',
              'It downloads code over Wi-Fi on every boot.',
              'It runs strictly from 8-bit EEPROM.',
              'It stores instructions inside GPIO pins.'
            ],
            correctIndex: 0,
            explanation: 'The RP2040 maps external QSPI flash into memory address space via its XIP cache and allows time-critical functions to be pinned directly in SRAM.'
          },
          {
            question: 'What is the purpose of the BOOTSEL button on a Raspberry Pi Pico?',
            options: [
              'Holding it during reset/power-up boots the ROM USB Mass Storage (UF2) bootloader so firmware can be dragged and dropped.',
              'It doubles the clock frequency to 266 MHz.',
              'It switches Core 0 to Python mode.',
              'It resets the external sensor.'
            ],
            correctIndex: 0,
            explanation: 'BOOTSEL instructs the internal boot ROM to enumerate as RPI-RP2 USB flash drive for effortless UF2 firmware updates.'
          },
          {
            question: 'Why does RP2040 divide its 264 KB SRAM across 6 striped banks?',
            options: [
              'So Core 0, Core 1, and DMA channels can access different banks simultaneously without bus contention.',
              'To separate C variables from C++ variables.',
              'Because each bank is 8 bits wide.',
              'To force a 10 ms wait between reads.'
            ],
            correctIndex: 0,
            explanation: 'Striped SRAM banks allow simultaneous single-cycle memory transactions by both cores and DMA engines.'
          }
        ]
      },
      {
        id: 'pico_rp2040_t2',
        name: 'Dual-Core Programming & Hardware Inter-Core FIFOs',
        desc: 'Launching Core 1 with multicore_launch_core1() and passing data safely via 32-bit hardware FIFO mailboxes.',
        theory: `### Symmetric Dual-Core Execution on RP2040
The RP2040 provides two full ARM Cortex-M0+ cores (**Core 0** and **Core 1**), linked by two hardware **8-deep, 32-bit Inter-Core FIFOs** (one Core 0 → Core 1, one Core 1 → Core 0) plus **32 hardware spinlocks**.

#### Why Hardware FIFOs Beat Shared Globals
* Writing a shared global struct from Core 0 while Core 1 reads it causes tearing and race conditions.
* \`multicore_fifo_push_blocking(val)\` pushes a 32-bit word (or pointer!) atomically into the hardware FIFO and optionally raises an \`SIO_IRQ_PROC1\` interrupt on the receiving core!
* **Important Rule**: When Core 1 executes flash writes, Core 0 must pause flash XIP accesses (using \`multicore_lockout_victim_init()\`) because both cores share the single external QSPI flash chip.`,
        code: `#include <stdio.h>
#include "pico/stdlib.h"
#include "pico/multicore.h"

void core1_dsp_worker(void) {
    while (true) {
        // Sleeps cleanly (__wfe) until Core 0 pushes a command into FIFO!
        uint32_t rawSample = multicore_fifo_pop_blocking();
        uint32_t squared = rawSample * rawSample;

        // Return processed result back to Core 0 FIFO
        multicore_fifo_push_blocking(squared);
    }
}

int main() {
    stdio_init_all();
    multicore_launch_core1(core1_dsp_worker);

    for (uint32_t x = 1; x <= 10; x++) {
        multicore_fifo_push_blocking(x);
        uint32_t result = multicore_fifo_pop_blocking();
        printf("Core 0 sent %lu -> Core 1 returned %lu\\n", x, result);
        sleep_ms(200);
    }
}`,
        simulationSpec: [
          {
            title: '1. Launch Core 1 Entry Point',
            description: 'Core 0 sends handshake sequence over FIFO waking Core 1 from boot ROM sleep into core1_dsp_worker().',
            highlightCode: 'multicore_launch_core1(core1_dsp_worker);',
            stateSummary: 'Core 0: Active (Main) | Core 1: Active (DSP Worker)'
          },
          {
            title: '2. Core 0 Pushes 32-Bit Word to Hardware FIFO',
            description: 'multicore_fifo_push_blocking(x) writes SIO->FIFO_WR and fires SEV event to wake Core 1.',
            highlightCode: 'multicore_fifo_push_blocking(x);',
            stateSummary: 'FIFO 0->1 Depth: 1 / 8 | Core 1 Waking'
          },
          {
            title: '3. Core 1 Pops & Computes in True Parallel',
            description: 'Core 1 pops x, multiplies x*x on its own ALU, and pushes result into reverse FIFO 1->0.',
            highlightCode: 'uint32_t squared = rawSample * rawSample;',
            stateSummary: 'FIFO 1->0 Depth: 1 / 8 | Parallel Core Load: 2x'
          },
          {
            title: '4. Core 0 Reads Verified Response',
            description: 'Core 0 pops squared result cleanly without mutexes or polling loops.',
            highlightCode: 'uint32_t result = multicore_fifo_pop_blocking();',
            stateSummary: 'Both FIFOs: Empty | Zero Data Races'
          }
        ],
        quiz: [
          {
            question: 'How deep is each directional hardware inter-core FIFO on the RP2040?',
            options: [
              '8 entries of 32-bit words in each direction (Core 0 -> 1 and Core 1 -> 0).',
              '1 entry of 8 bits.',
              '1,024 entries of 64 bits.',
              'Infinite depth stored in Flash.'
            ],
            correctIndex: 0,
            explanation: 'RP2040’s SIO block includes two 8-word deep, 32-bit hardware FIFOs between the two cores.'
          },
          {
            question: 'Why does the Pico SDK require multicore_lockout when one core writes to external QSPI Flash?',
            options: [
              'Both cores share the same physical QSPI Flash chip; if Core 1 fetches code via XIP while Core 0 programs flash, XIP reads fail and crash.',
              'Flash memory can only be written at 1 Hz.',
              'Core 1 does not have access to SRAM.',
              'USB interrupts stop working permanently.'
            ],
            correctIndex: 0,
            explanation: 'During flash erase/program, the QSPI controller exits XIP mode; the other core must run in SRAM or pause via multicore_lockout.'
          },
          {
            question: 'What happens if Core 1 calls multicore_fifo_pop_blocking() when the FIFO is empty?',
            options: [
              'Core 1 executes a low-power Wait-For-Event (__wfe) until Core 0 pushes data and triggers an event.',
              'It returns 0 immediately.',
              'It resets Core 0.',
              'It throws a C++ exception.'
            ],
            correctIndex: 0,
            explanation: 'Blocking FIFO calls sleep efficiently with __wfe() until hardware signals FIFO status change.'
          }
        ]
      },
      {
        id: 'pico_rp2040_t3',
        name: 'Programmable I/O (PIO) State Machines Explained',
        desc: 'Building custom deterministic hardware protocols (WS2812 NeoPixels, VGA, I2S) in 9-instruction PIO assembly.',
        theory: `### What Makes RP2040 PIO Unique?
Most microcontrollers rely on fixed silicon peripherals (UART, SPI, I2C). If you need **4 extra UARTs**, **WS2812B NeoPixel timing (400 ns precision)**, or **DVI/VGA video output**, normal MCUs must bit-bang on the CPU—wasting 100% CPU and suffering interrupt jitter.

#### RP2040's Secret Weapon: 2 PIO Blocks × 4 State Machines = 8 Engines
* Each **PIO State Machine** is a tiny deterministic co-processor with its own **fractional clock divider**, **TX/RX 4-word FIFOs**, and **9 simple assembly instructions** (\`JMP\`, \`WAIT\`, \`IN\`, \`OUT\`, \`PUSH\`, \`PULL\`, \`MOV\`, \`IRQ\`, \`SET\`).
* Every instruction executes in **exactly 1 clock cycle** (plus optional 0–31 cycle \`[delay]\` side-set), giving **nanosecond-accurate waveforms** with **0% CPU usage**!`,
        code: `// PIO Assembly (.pio) + C Host: Deterministic 1-cycle-accurate square wave / NeoPixel pulse
/* --- blink.pio ---
.program blink
    pull block      ; Wait for CPU/DMA to push delay count into OSR
    mov y, osr      ; Save delay count in scratch Y
loop:
    set pins, 1 [1] ; Drive pin HIGH for 2 PIO cycles
    set pins, 0 [1] ; Drive pin LOW for 2 PIO cycles
    jmp loop
*/

// Host C initialization on Core 0:
#include "hardware/pio.h"
#include "blink.pio.h"

void start_pio_waveform(PIO pio, uint sm, uint pin, float clkdiv) {
    uint offset = pio_add_program(pio, &blink_program);
    pio_sm_config cfg = blink_program_get_default_config(offset);
    sm_config_set_set_pins(&cfg, pin, 1);
    sm_config_set_clkdiv(&cfg, clkdiv); // Exact fractional frequency!
    pio_gpio_init(pio, pin);
    pio_sm_set_consecutive_pindirs(pio, sm, pin, 1, true);
    pio_sm_init(pio, sm, offset, &cfg);
    pio_sm_set_enabled(pio, sm, true); // Runs forever with 0% CPU load!
}`,
        simulationSpec: [
          {
            title: '1. Load 9-Instruction Program into PIO RAM',
            description: 'pio_add_program() writes compact 16-bit PIO opcodes into the shared 32-instruction PIO memory.',
            highlightCode: 'uint offset = pio_add_program(pio0, &blink_program);',
            stateSummary: 'PIO0 Instr Mem: 4 / 32 slots used | SM0: Idle'
          },
          {
            title: '2. Configure Fractional Clock Divider & Pin Map',
            description: 'State Machine 0 maps SET pin to target GPIO and sets clkdiv for nanosecond timing resolution.',
            highlightCode: 'sm_config_set_clkdiv(&cfg, clkdiv);',
            stateSummary: 'SM0 Clock: Deterministic | CPU Load: 0.0%'
          },
          {
            title: '3. State Machine Drives Pin Independently',
            description: 'set pins, 1 [1] sets pin HIGH for exact 2 cycles while Core 0 and Core 1 are free for other work or asleep.',
            highlightCode: 'set pins, 1 [1] ; Zero-jitter hardware pulse',
            stateSummary: 'Pin State: HIGH (Exact 2 cycles) | Jitter: 0 ns'
          },
          {
            title: '4. Continuous Loop Fed by DMA/FIFO',
            description: 'DMA can stream pixel buffers into PIO TX FIFO continuously with zero CPU intervention.',
            highlightCode: 'pio_sm_set_enabled(pio, sm, true);',
            stateSummary: 'Hardware Protocol Running | CPU Free: 100%'
          }
        ],
        quiz: [
          {
            question: 'How many independent PIO State Machines does an RP2040 microcontroller contain in total?',
            options: [
              '8 State Machines (2 PIO blocks with 4 State Machines each).',
              '1 State Machine.',
              '2 State Machines.',
              '64 State Machines.'
            ],
            correctIndex: 0,
            explanation: 'The RP2040 has pio0 and pio1, each housing 4 independent State Machines with 32 shared instruction slots.'
          },
          {
            question: 'Why is PIO vastly superior to CPU bit-banging for protocols like WS2812B LEDs or DPI displays?',
            options: [
              'PIO executes instructions deterministically in exact single clock cycles independent of CPU interrupts and consumes 0% CPU time.',
              'PIO runs Python scripts natively.',
              'PIO boosts supply voltage to 12V.',
              'PIO removes the need for ground wires.'
            ],
            correctIndex: 0,
            explanation: 'CPU interrupts introduce jitter that corrupts WS2812B nanosecond pulses; PIO runs autonomously in dedicated state-machine hardware.'
          },
          {
            question: 'How many total instructions exist in the RP2040 PIO assembly instruction set?',
            options: [
              '9 instructions (JMP, WAIT, IN, OUT, PUSH, PULL, MOV, IRQ, SET).',
              '256 x86 instructions.',
              '128 floating-point instructions.',
              'Only 2 instructions.'
            ],
            correctIndex: 0,
            explanation: 'PIO keeps silicon tiny and deterministic with 9 specialized I/O and bit-shifting instructions.'
          }
        ]
      }
    ]
  },
  {
    id: 'rpi_dma_iot',
    number: 3,
    name: 'DMA Transfers, Watchdogs & Edge IoT',
    summary: 'RP2040 zero-CPU DMA ping-pong buffers, Linux/Pico hardware watchdogs, and resilient MQTT telemetry.',
    topics: [
      {
        id: 'rpi_dma_iot_t1',
        name: 'RP2040 DMA Ping-Pong Buffers & Zero-CPU Audio/ADC',
        desc: 'Chaining two DMA channels so continuous ADC/I2S sampling never drops a sample during buffer processing.',
        theory: `### Eliminating Buffer Overruns with Ping-Pong DMA
If a single DMA channel fills a 1,024-sample ADC buffer and stops to fire an interrupt, any samples arriving while the CPU restarts DMA are **lost**!

#### How Ping-Pong (Double-Buffered) Chaining Works on RP2040
RP2040 features **12 independent DMA channels** that can **chain directly to each other in hardware** with zero CPU delay:
1. **DMA Channel A** fills \`Buffer_Ping\` while triggering \`IRQ_0\` at completion and automatically **chaining** (\`chain_to = Chan B\`) to start Channel B on the very next clock cycle!
2. While **DMA Channel B** fills \`Buffer_Pong\`, the CPU calmly processes/FFTs \`Buffer_Ping\`.
3. Channel B finishes, chains back to Channel A, and repeats indefinitely with **zero dropped samples**!`,
        code: `#include "hardware/dma.h"
#include "hardware/adc.h"

#define SAMPLES 512
uint16_t buf_ping[SAMPLES];
uint16_t buf_pong[SAMPLES];
int dma_a, dma_b;

void setup_ping_pong_dma(void) {
    dma_a = dma_claim_unused_channel(true);
    dma_b = dma_claim_unused_channel(true);

    dma_channel_config cfg_a = dma_channel_get_default_config(dma_a);
    channel_config_set_transfer_data_size(&cfg_a, DMA_SIZE_16);
    channel_config_set_read_increment(&cfg_a, false); // Fixed ADC FIFO reg
    channel_config_set_write_increment(&cfg_a, true); // Advance array ptr
    channel_config_set_dreq(&cfg_a, DREQ_ADC);        // Pace by ADC clock
    channel_config_set_chain_to(&cfg_a, dma_b);       // Auto-start B when A finishes!

    dma_channel_configure(dma_a, &cfg_a, buf_ping, &adc_hw->fifo, SAMPLES, true);
}`,
        simulationSpec: [
          {
            title: '1. Configure Chained DMA Channels A & B',
            description: 'Channel A reads fixed adc_hw->fifo paced by DREQ_ADC and sets chain_to = dma_b.',
            highlightCode: 'channel_config_set_chain_to(&cfg_a, dma_b);',
            stateSummary: 'DMA A: Active -> buf_ping | DMA B: Armed (Chained)'
          },
          {
            title: '2. Zero-CPU Transfer into buf_ping',
            description: 'Every ADC conversion triggers DREQ_ADC; DMA moves 16-bit sample into SRAM while CPU sleeps or runs Wi-Fi.',
            highlightCode: '// 512 samples transferred with 0 CPU interrupts',
            stateSummary: 'Progress: 512 / 512 | CPU Interrupts During Capture: 0'
          },
          {
            title: '3. Instant Hardware Chain Handoff (A -> B)',
            description: 'On sample 512, hardware triggers Channel B immediately on the next cycle and raises IRQ for Ping.',
            highlightCode: '// Hardware chain_to triggers DMA B in 1 cycle',
            stateSummary: 'DMA B: Active -> buf_pong | Dropped Samples: 0'
          },
          {
            title: '4. CPU Processes Ping While Pong Fills',
            description: 'CPU safely reads buf_ping for FFT/logging while DMA B fills buf_pong concurrently.',
            highlightCode: 'ProcessAudioBlock(buf_ping, SAMPLES);',
            stateSummary: 'Double-Buffered Continuous Stream: 100% Lossless'
          }
        ],
        quiz: [
          {
            question: 'What problem does DMA channel chaining (ping-pong double buffering) eliminate?',
            options: [
              'Dropped samples between the moment one buffer finishes filling and the CPU re-arms the next transfer.',
              'Power consumption of the GPIO pins.',
              'The need for an ADC peripheral.',
              'Compiler syntax warnings.'
            ],
            correctIndex: 0,
            explanation: 'Hardware chaining starts the second DMA channel on the exact cycle the first finishes, eliminating software re-arm blind spots.'
          },
          {
            question: 'Why must read_increment be false and write_increment be true when DMA reads an ADC FIFO into an array?',
            options: [
              'The source ADC FIFO register stays at one fixed hardware address, while destination RAM addresses must advance per sample.',
              'Because arrays live at address 0.',
              'To reverse the byte order of the samples.',
              'Because RP2040 DMA cannot increment read addresses.'
            ],
            correctIndex: 0,
            explanation: 'Peripheral data registers are stationary memory-mapped addresses; only the RAM buffer pointer increments.'
          },
          {
            question: 'What is DREQ_ADC in DMA configuration?',
            options: [
              'A hardware Data Request pacing signal so DMA transfers one sample only when the ADC finishes a conversion.',
              'A software delay function.',
              'An error interrupt flag.',
              'The maximum RAM size.'
            ],
            correctIndex: 0,
            explanation: 'DREQ throttles DMA transfers to match the exact peripheral data rate instead of reading stale FIFO values at 133 MHz.'
          }
        ]
      },
      {
        id: 'rpi_dma_iot_t2',
        name: 'Hardware Watchdogs on Linux & RP2040',
        desc: 'Guaranteeing unattended field devices auto-recover from kernel panics or deadlocked firmware.',
        theory: `### Unattended Field Reliability with Hardware Watchdogs
Remote weather stations, smart meters, and factory gateways cannot wait for someone to unplug and replug power when software hangs. A **Hardware Watchdog Timer (WDT)** is an independent silicon countdown circuit: if software fails to "pet/kick" it before timeout expires, hardware **forcibly resets the processor**.

#### Two Watchdog Implementations
1. **Raspberry Pi Linux (\`/dev/watchdog\`)**: Broadcom BCM2835/RP1 hardware watchdog counts down (max ~15 seconds). Configure \`RuntimeWatchdogSec=15\` in \`/etc/systemd/system.conf\` so \`systemd\` kicks \`/dev/watchdog\` automatically—if the Linux kernel freezes or \`systemd\` hangs, the Pi power-cycles cleanly!
2. **RP2040 Pico SDK (\`watchdog_enable\`)**: Call \`watchdog_enable(3000, 1)\` (3-second timeout, pause on JTAG debug). Call \`watchdog_update()\` strictly at the healthy end of your main loop (never inside an ISR!).`,
        code: `#include "hardware/watchdog.h"
#include "pico/stdlib.h"
#include <stdio.h>

int main() {
    stdio_init_all();

    // Diagnose why we booted! Did the watchdog catch a crash?
    if (watchdog_caused_reboot()) {
        printf("[RECOVERY] Rebooted by Hardware Watchdog after firmware hang!\\n");
        LogFaultToFlashScratchRegister(watchdog_hw->scratch[0]);
    }

    // Arm 2000 ms hardware watchdog (pause_on_debug = true)
    watchdog_enable(2000, 1);

    while (true) {
        RunCriticalControlChecks();
        // Reset 2000 ms countdown ONLY after healthy loop completion
        watchdog_update();
        sleep_ms(250);
    }
}`,
        simulationSpec: [
          {
            title: '1. Inspect Reset Cause at Boot',
            description: 'watchdog_caused_reboot() checks WDT->REASON register and reads surviving scratch[0] fault breadcrumb.',
            highlightCode: 'if (watchdog_caused_reboot())',
            stateSummary: 'Boot Cause: Power-On | WDT Armed: 2000 ms'
          },
          {
            title: '2. Healthy Loop Kicks Watchdog Every 250 ms',
            description: 'watchdog_update() reloads countdown back to 2000 ms at the end of each healthy loop pass.',
            highlightCode: 'watchdog_update();',
            stateSummary: 'WDT Remaining: 2000 ms (Reset) | System Healthy'
          },
          {
            title: '3. Simulated Deadlock / Infinite Loop Hang',
            description: 'I2C sensor locks bus forever; main loop never reaches watchdog_update(). Countdown hits 500 -> 0 ms.',
            highlightCode: '// Hung waiting on broken I2C clock stretch...',
            stateSummary: 'WDT Remaining: 0 ms -> HARDWARE RESET TRIGGERED!'
          },
          {
            title: '4. Automatic Clean Reboot & Recovery Log',
            description: 'Silicon asserts reset line, clears hung I2C state, and logs watchdog_caused_reboot() == true on restart.',
            highlightCode: 'LogFaultToFlashScratchRegister(...);',
            stateSummary: 'System Recovered Autonomously | Uptime Restored'
          }
        ],
        quiz: [
          {
            question: 'Why should you NEVER call watchdog_update() inside a periodic timer Interrupt Service Routine (ISR)?',
            options: [
              'If the main application loop deadlocks while timer interrupts keep firing, the ISR would keep petting the watchdog and mask the hang!',
              'Watchdog registers are invisible inside ISRs.',
              'Calling watchdog_update() in an ISR triggers an immediate reset.',
              'ISRs run slower than the main loop.'
            ],
            correctIndex: 0,
            explanation: 'A watchdog must verify that the main application control flow is healthy; petting it inside an independent timer ISR defeats deadlock detection.'
          },
          {
            question: 'What are the RP2040 watchdog scratch registers (watchdog_hw->scratch[0..7]) useful for?',
            options: [
              'Storing small fault codes or state breadcrumbs that survive across a watchdog-triggered reboot.',
              'Increasing SRAM capacity by 8 MB.',
              'Configuring USB Wi-Fi passwords.',
              'Driving PWM servo motors.'
            ],
            correctIndex: 0,
            explanation: 'Watchdog scratch registers retain their 32-bit values across soft/watchdog resets so firmware can diagnose what caused the crash.'
          },
          {
            question: 'On Raspberry Pi Linux, what is the maximum hardware timeout window of the built-in BCM watchdog?',
            options: [
              'Roughly 15 seconds (systemd RuntimeWatchdogSec=15).',
              '24 hours.',
              '1 millisecond.',
              '1 year.'
            ],
            correctIndex: 0,
            explanation: 'The Broadcom watchdog counter wraps near 15–16 seconds, so systemd kicks /dev/watchdog well before 15s.'
          }
        ]
      },
      {
        id: 'rpi_dma_iot_t3',
        name: 'MQTT Telemetry & Resilient Edge Gateways',
        desc: 'Building offline-tolerant IoT telemetry pipelines with QoS levels, Last Will & Testament, and SQLite buffering.',
        theory: `### Industrial MQTT on Raspberry Pi Gateways
A Raspberry Pi commonly acts as an **Edge Gateway**: collecting Modbus/BLE/I2C sensor data and publishing it via **MQTT** (using \`Mosquitto\` broker + \`paho-mqtt\` Python client) over unstable cellular or Wi-Fi links.

#### Three Essential Reliability Features
1. **QoS 1 (At Least Once)** vs. **QoS 0 (Fire & Forget)**: Use QoS 1 for important telemetry/commands so \`PUBACK\` confirms broker receipt.
2. **Last Will and Testament (LWT)**: Register an LWT message (e.g., \`devices/pi-01/status = "offline"\` with \`retain=True\`) during \`connect()\`. If the Pi loses power abruptly, the broker automatically publishes the offline alert when keepalive expires!
3. **Local Store-and-Forward**: Never drop sensor readings when Wi-Fi disconnects—buffer unsent JSON payloads in a local **SQLite** file and drain them once \`on_connect\` fires!`,
        code: `import json, time
import paho.mqtt.client as mqtt

BROKER = "mqtt.example.local"
TOPIC_DATA = "factory/line1/telemetry"
TOPIC_STATUS = "factory/line1/status"

client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="rpi-gateway-01")
# Broker auto-publishes "offline" if Pi disconnects ungracefully!
client.will_set(TOPIC_STATUS, payload="offline", qos=1, retain=True)

def on_connect(c, userdata, flags, reason_code, properties):
    if reason_code == 0:
        c.publish(TOPIC_STATUS, payload="online", qos=1, retain=True)

client.on_connect = on_connect
client.connect_async(BROKER, 1883, keepalive=30)
client.loop_start()

payload = json.dumps({"temp_c": 41.8, "vibration_rms": 0.14, "ts": time.time()})
client.publish(TOPIC_DATA, payload, qos=1)`,
        simulationSpec: [
          {
            title: '1. Register Last Will & Connect Asynchronously',
            description: 'client.will_set() registers retained LWT "offline" message on broker before starting background network thread.',
            highlightCode: 'client.will_set(TOPIC_STATUS, "offline", qos=1, retain=True)',
            stateSummary: 'Client: rpi-gateway-01 | LWT Armed | Keepalive: 30s'
          },
          {
            title: '2. Broker Confirms Connection & Publishes Online',
            description: 'on_connect fires -> publishes retained "online" status so dashboards know gateway is live.',
            highlightCode: 'c.publish(TOPIC_STATUS, "online", qos=1, retain=True)',
            stateSummary: 'Status: ONLINE (Retained) | MQTT Socket: Connected'
          },
          {
            title: '3. Publish QoS 1 Telemetry with PUBACK',
            description: 'Payload sent with QoS 1; client holds packet until broker replies with PUBACK confirmation.',
            highlightCode: 'client.publish(TOPIC_DATA, payload, qos=1)',
            stateSummary: 'Packet ID 1: Sent -> PUBACK Received (Guaranteed Delivery)'
          },
          {
            title: '4. Power Cut Triggers Broker LWT',
            description: 'If Pi loses power for >1.5× keepalive (45s), broker automatically notifies subscribers with "offline".',
            highlightCode: '// Keepalive timeout -> Broker publishes LWT "offline"',
            stateSummary: 'Dashboards Alerted: Gateway Offline Automatically'
          }
        ],
        quiz: [
          {
            question: 'What happens when a Raspberry Pi configured with an MQTT Last Will & Testament (LWT) suddenly loses power?',
            options: [
              'Once the keepalive timeout expires, the MQTT broker automatically publishes the pre-registered LWT message to subscribers.',
              'The Raspberry Pi wakes itself back up to send a goodbye packet.',
              'All previous messages are deleted from subscribers.',
              'MQTT switches to HTTP automatically.'
            ],
            correctIndex: 0,
            explanation: 'LWT is stored on the broker during CONNECT specifically to notify others when a client disappears ungracefully.'
          },
          {
            question: 'What does setting retain=True on an MQTT status topic accomplish?',
            options: [
              'The broker saves the last published message and delivers it immediately to any new subscriber that connects later.',
              'It disables encryption.',
              'It sends the message 10 times per second.',
              'It saves the message to the Pi’s SD card only.'
            ],
            correctIndex: 0,
            explanation: 'Retained messages allow newly opened dashboards to instantly see the current online/offline state without waiting for the next publish.'
          },
          {
            question: 'Which MQTT QoS level guarantees delivery at least once via PUBACK acknowledgment without the 4-packet overhead of QoS 2?',
            options: [
              'QoS 1.',
              'QoS 0.',
              'QoS 3.',
              'QoS -1.'
            ],
            correctIndex: 0,
            explanation: 'QoS 1 uses PUBLISH + PUBACK for reliable delivery with minimal bandwidth overhead.'
          }
        ]
      }
    ]
  }
];
