import { CurriculumChapter } from './types';

export const PYTHON_CURRICULUM: CurriculumChapter[] = [
  {
    id: 'py_internals',
    number: 1,
    name: 'CPython Execution, Memory & Reference Counting',
    summary: 'Bytecode compilation, PyObject heap model, reference counting + cyclic GC, and mutability traps.',
    topics: [
      {
        id: 'py_internals_t1',
        name: 'CPython Compilation, Bytecode & the dis Module',
        desc: 'How Python compiles .py source into .pyc bytecode instructions executed by the CPython stack VM.',
        theory: `### Python Is Both Compiled and Interpreted
Before a single line of Python runs, **CPython** compiles your \`.py\` text file into platform-independent **bytecode** (\`.pyc\` inside \`__pycache__\`) and executes those opcodes inside a C-based **stack virtual machine**.

#### Inspecting Exact Bytecode with \`dis\`
Using Python's built-in \`dis\` module reveals why certain patterns (like local variable \`LOAD_FAST\` vs. global \`LOAD_GLOBAL\`, or list comprehensions vs. \`append()\` loops) differ dramatically in speed:
* **\`LOAD_FAST\`** indexes a fixed C array of local variables (very fast!).
* **\`LOAD_GLOBAL\`** performs dictionary hash lookups across module & builtin namespaces.`,
        code: `import dis

def compute_voltage(adc_raw: int, vref: float = 3.3) -> float:
    scale = vref / 4095.0
    return adc_raw * scale

# Disassemble compiled CPython bytecode opcodes!
dis.dis(compute_voltage)`,
        simulationSpec: [
          {
            title: '1. Lexical Scan & AST Parsing',
            description: 'CPython parser builds an Abstract Syntax Tree from compute_voltage() source text.',
            highlightCode: 'def compute_voltage(adc_raw: int, vref: float = 3.3):',
            stateSummary: 'Stage: Parser -> AST | Syntax Validated'
          },
          {
            title: '2. Compile AST to CodeObject Bytecode',
            description: 'Compiler emits compact stack opcodes (LOAD_FAST, BINARY_OP, RETURN_VALUE) cached in __pycache__.',
            highlightCode: 'co_code: LOAD_FAST 1 / LOAD_CONST 1 -> STORE_FAST 2',
            stateSummary: 'Local Slots: [adc_raw, vref, scale] | Stack Depth: 2'
          },
          {
            title: '3. CPython VM Evaluation Loop',
            description: 'Virtual machine pops operands onto C value stack and executes BINARY_OP multiply.',
            highlightCode: 'return adc_raw * scale',
            stateSummary: 'Opcode: LOAD_FAST 0, LOAD_FAST 2, BINARY_OP (*)'
          },
          {
            title: '4. dis.dis() Prints Opcodes',
            description: 'Inspecting dis output confirms local lookups use fast LOAD_FAST array indexing.',
            highlightCode: 'dis.dis(compute_voltage)',
            stateSummary: 'Bytecode Inspected | Fast Local Access Verified'
          }
        ],
        quiz: [
          {
            question: 'What is stored inside Python’s __pycache__/*.pyc files?',
            options: [
              'Compiled CPython bytecode cached to skip re-parsing unchanged .py source files on import.',
              'Native x86/ARM machine code compiled by GCC.',
              'Encrypted user passwords.',
              'Raw git commit logs.'
            ],
            correctIndex: 0,
            explanation: '.pyc files cache the compiled CodeObject bytecode so subsequent imports load faster.'
          },
          {
            question: 'Why are local variables inside a Python function faster to access than module-level global variables?',
            options: [
              'Local variables use fixed array-indexed LOAD_FAST opcodes, whereas globals use dictionary hash lookups (LOAD_GLOBAL).',
              'Global variables are stored on the hard drive.',
              'Local variables bypass the Python GIL.',
              'Global variables are re-parsed from text on every read.'
            ],
            correctIndex: 0,
            explanation: 'CPython stores function locals in a compact C pointer array indexed by integer slot rather than hash-table lookups.'
          },
          {
            question: 'Which standard library module lets you inspect the bytecode opcodes of any Python function?',
            options: [
              'dis',
              'json',
              'math',
              'os'
            ],
            correctIndex: 0,
            explanation: 'The dis (disassembler) module prints CPython bytecode instructions for functions, classes, and code objects.'
          }
        ]
      },
      {
        id: 'py_internals_t2',
        name: 'Reference Counting, Cyclic GC & Memory Aliases',
        desc: 'How PyObject ob_refcnt frees memory immediately—and when generational garbage collection steps in for reference cycles.',
        theory: `### Everything in Python Is a Heap \`PyObject\`
In C, \`int x = 5\` stores 4 raw bytes on the stack. In Python, \`x = 5\` binds a **name** (\`x\`) to a heap-allocated \`PyObject\` containing a **type pointer** and a **reference count (\`ob_refcnt\`)**.

#### Two-Layer Memory Reclamation
1. **Primary Mechanism — Reference Counting**: Every assignment (\`b = a\`) increments \`ob_refcnt\`; leaving scope or calling \`del b\` decrements it. The moment \`ob_refcnt == 0\`, memory is freed **deterministically and immediately**!
2. **Secondary Mechanism — Cyclic Garbage Collector (\`gc\`)**: If \`node_a.next = node_b\` and \`node_b.next = node_a\`, their refcounts stay \`1\` forever even after both names are deleted! Python's **3-generation cyclic GC** periodically scans container objects (\`list\`, \`dict\`, class instances) to detect and reclaim unreachable cycles.`,
        code: `import sys
import gc

payload = [10, 20, 30]
print("Initial refcount (includes getrefcount arg):", sys.getrefcount(payload))

alias = payload
print("After alias = payload:", sys.getrefcount(payload))

del alias
print("After del alias:", sys.getrefcount(payload))

# Demonstrating a reference cycle caught only by cyclic GC:
a, b = [], []
a.append(b); b.append(a)
del a, b
collected = gc.collect()
print("Unreachable cycle objects reclaimed by cyclic GC:", collected)`,
        simulationSpec: [
          {
            title: '1. Allocate PyListObject on Heap',
            description: 'payload = [10, 20, 30] allocates PyListObject with ob_refcnt = 1.',
            highlightCode: 'payload = [10, 20, 30]',
            stateSummary: 'Heap Addr: id(payload) | ob_refcnt: 1'
          },
          {
            title: '2. Alias Assignment Increments ob_refcnt',
            description: 'alias = payload does NOT copy the list—both names point to the same PyObject (ob_refcnt -> 2).',
            highlightCode: 'alias = payload',
            stateSummary: 'Aliases: [payload, alias] | ob_refcnt: 2'
          },
          {
            title: '3. del alias Decrements ob_refcnt',
            description: 'Removing alias drops ob_refcnt 2 -> 1; object stays alive because payload still references it.',
            highlightCode: 'del alias',
            stateSummary: 'Aliases: [payload] | ob_refcnt: 1'
          },
          {
            title: '4. Cyclic GC Sweeps Circular References',
            description: 'a <-> b cycle stays at refcount 1 after del a, b; gc.collect() breaks the unreachable cycle.',
            highlightCode: 'gc.collect()',
            stateSummary: 'Cycle Broken | Heap Memory Reclaimed'
          }
        ],
        quiz: [
          {
            question: 'Why does sys.getrefcount(x) return 2 even when only a single variable x points to a new list?',
            options: [
              'Because passing x as an argument into sys.getrefcount() temporarily creates a second reference for the duration of the call.',
              'Because Python always allocates two copies of every list.',
              'Because the garbage collector holds a permanent reference.',
              'Because list indices count as references.'
            ],
            correctIndex: 0,
            explanation: 'Calling sys.getrefcount(x) binds the parameter inside the function frame, temporarily adding +1 to ob_refcnt.'
          },
          {
            question: 'What kind of memory leak can reference counting ALONE fail to reclaim?',
            options: [
              'Reference cycles where objects point to each other (e.g. a.next = b and b.next = a), keeping refcounts >= 1.',
              'Deleting a local integer inside a function.',
              'Reassigning a string variable.',
              'Closing a file.'
            ],
            correctIndex: 0,
            explanation: 'In a closed cycle, every object retains ob_refcnt >= 1 even when unreachable from root scopes; Python’s cyclic GC collects these.'
          },
          {
            question: 'If b = a is executed where a = [1, 2, 3], what happens if you run b.append(4)?',
            options: [
              'Both a and b now evaluate to [1, 2, 3, 4] because they are aliases pointing to the exact same list object.',
              'Only b changes; a remains [1, 2, 3].',
              'Python raises a TypeError.',
              'a is automatically deleted.'
            ],
            correctIndex: 0,
            explanation: 'Assignment in Python binds names to object references without copying mutable containers.'
          }
        ]
      },
      {
        id: 'py_internals_t3',
        name: 'Mutability, Shallow vs. Deep Copy & Default Argument Traps',
        desc: 'Why def f(items=[]): leaks state across calls, and choosing between =, copy(), and deepcopy().',
        theory: `### Mutability Pitfalls Every Python Engineer Must Master
In Python, types split cleanly into **Immutable** (\`int\`, \`float\`, \`str\`, \`tuple\`, \`frozenset\`) and **Mutable** (\`list\`, \`dict\`, \`set\`, custom objects).

#### 1. The Classic Mutable Default Argument Bug
Default function arguments in Python are evaluated **ONLY ONCE at \`def\` compile time**—NOT on every function call!
* Writing \`def add_reading(val, buf=[]):\` creates **one shared list** reused across every future call that omits \`buf\`!
* **Fix**: Always write \`def add_reading(val, buf=None):\` and initialize \`if buf is None: buf = []\` inside the body.

#### 2. Shallow Copy (\`copy.copy\` / \`lst[:]\`) vs. Deep Copy (\`copy.deepcopy\`)
* **Shallow copy** builds a new outer list, **but inner nested lists/dicts are still shared references**!
* **Deep copy** recursively clones every nested object so mutations never leak back to the original.`,
        code: `import copy

# WRONG: buf=[] is created ONCE at function definition time!
def append_buggy(val, buf=[]):
    buf.append(val)
    return buf

# RIGHT: Sentinel None creates a fresh list per call
def append_safe(val, buf=None):
    if buf is None:
        buf = []
    buf.append(val)
    return buf

nested = [[1, 2], [3, 4]]
shallow = nested.copy()
deep = copy.deepcopy(nested)

shallow[0].append(99) # Mutates nested[0] too!
deep[1].append(88)    # Leaves nested[1] untouched!
print("Original:", nested) # [[1, 2, 99], [3, 4]]`,
        simulationSpec: [
          {
            title: '1. Function Definition Allocates Default Once',
            description: 'Python stores default arguments inside __defaults__ tuple on the function object at module load time.',
            highlightCode: 'def append_buggy(val, buf=[]):',
            stateSummary: 'append_buggy.__defaults__ = ([],) // Persistent across calls!'
          },
          {
            title: '2. Repeated Calls Mutate Shared Default',
            description: 'Calling append_buggy(1) then append_buggy(2) returns [1, 2] instead of [2]!',
            highlightCode: 'append_safe(val, buf=None)',
            stateSummary: 'Safe Pattern: None Sentinel Allocates Fresh [] Inside Call'
          },
          {
            title: '3. Shallow Copy Shares Nested Inner List',
            description: 'shallow = nested.copy() creates new outer container, but shallow[0] points to same list as nested[0].',
            highlightCode: 'shallow[0].append(99)',
            stateSummary: 'nested[0] Mutated! -> [1, 2, 99]'
          },
          {
            title: '4. Deepcopy Isolates Complete Object Graph',
            description: 'copy.deepcopy() recursively duplicates inner lists so deep[1].append(88) never affects nested.',
            highlightCode: 'deep[1].append(88)',
            stateSummary: 'nested[1] Intact: [3, 4] | deep[1]: [3, 4, 88]'
          }
        ],
        quiz: [
          {
            question: 'Why does def log_item(x, items=[]): accumulate items across separate calls when items is omitted?',
            options: [
              'Default argument expressions are evaluated once when the def statement executes, so all calls share that same list instance.',
              'Python caches all function return values automatically.',
              'Lists are immutable in Python.',
              'Garbage collection disables default arguments.'
            ],
            correctIndex: 0,
            explanation: 'Function __defaults__ are bound at definition time; mutating a mutable default persists across every subsequent call.'
          },
          {
            question: 'When copying a matrix [[1, 2], [3, 4]], what happens if you modify copy_m[0][0] = 99 after doing copy_m = m.copy()?',
            options: [
              'm[0][0] also becomes 99 because .copy() creates only a shallow copy.',
              'm remains completely unchanged.',
              'Python raises a MemoryError.',
              'm[0] becomes None.'
            ],
            correctIndex: 0,
            explanation: 'list.copy() copies only the outer list references; nested inner lists still point to the original inner objects.'
          },
          {
            question: 'What is the idiomatic fix for a mutable default parameter in Python?',
            options: [
              'Use None as the default (items=None) and set items = [] inside the function if items is None.',
              'Pass a tuple and cast it to int.',
              'Wrap the function in @staticmethod.',
              'Declare items as global.'
            ],
            correctIndex: 0,
            explanation: 'Using None as a sentinel guarantees a brand-new list is created inside each invocation.'
          }
        ]
      }
    ]
  },
  {
    id: 'py_collections',
    number: 2,
    name: 'Data Structures, Hash Tables & Comprehensions',
    summary: 'List vs. deque O(1) costs, Python compact dictionary internals, and generator memory efficiency.',
    topics: [
      {
        id: 'py_collections_t1',
        name: 'List Internals, Dynamic Over-Allocation & collections.deque',
        desc: 'Big-O cost of append() vs. pop(0) and why FIFO queues must use deque instead of Python lists.',
        theory: `### Under the Hood of Python \`list\` vs. \`deque\`
A Python \`list\` is **NOT a linked list**—it is a **contiguous dynamic array of \`PyObject*\` pointers** (just like C++ \`std::vector<PyObject*>\`)!

#### Why That Matters for Performance
* **\`lst[i]\` (Index Lookup)**: **O(1)** instant pointer arithmetic.
* **\`lst.append(x)\` / \`lst.pop()\` (End)**: **Amortized O(1)** because CPython over-allocates extra capacity (~12.5%) when resizing.
* **\`lst.insert(0, x)\` / \`lst.pop(0)\` (Front)**: **O(N)!!** Every remaining element in the array must be shifted right/left in memory! On a 100,000-element telemetry queue, \`pop(0)\` is catastrophic.

#### Use \`collections.deque\` for Queues & Sliding Windows
\`deque\` is implemented as a doubly-linked list of fixed-size C blocks, delivering **O(1)** \`appendleft()\` and \`popleft()\`—plus optional \`maxlen=N\` to create an automatic sliding ring buffer!`,
        code: `from collections import deque
import time

# Sliding window ring buffer for last 5 sensor samples (O(1) both ends!)
window = deque(maxlen=5)
for reading in [21.1, 21.4, 21.8, 22.0, 22.3, 22.7, 23.0]:
    window.append(reading)

print("Latest 5 samples:", list(window)) # [21.8, 22.0, 22.3, 22.7, 23.0]
oldest = window.popleft()               # O(1) unlike list.pop(0) O(N)!
print("Popped oldest in O(1):", oldest)`,
        simulationSpec: [
          {
            title: '1. Allocate Bounded Ring Deque (maxlen=5)',
            description: 'collections.deque(maxlen=5) allocates a doubly-linked block structure capped at 5 elements.',
            highlightCode: 'window = deque(maxlen=5)',
            stateSummary: 'Capacity: 5 | Length: 0 | End Operations: O(1)'
          },
          {
            title: '2. Push First 5 Readings',
            description: 'Appends fill deque [21.1, 21.4, 21.8, 22.0, 22.3] without shifting any elements.',
            highlightCode: 'window.append(reading)',
            stateSummary: 'Deque: [21.1, 21.4, 21.8, 22.0, 22.3] (Full)'
          },
          {
            title: '3. Auto-Evict Oldest on Overflow',
            description: 'Appending 22.7 and 23.0 automatically drops 21.1 and 21.4 from the left in O(1) time.',
            highlightCode: 'window.append(22.7); window.append(23.0)',
            stateSummary: 'Deque: [21.8, 22.0, 22.3, 22.7, 23.0]'
          },
          {
            title: '4. O(1) popleft() Extracts Oldest',
            description: 'popleft() removes 21.8 in constant time without shifting remaining pointers in RAM.',
            highlightCode: 'oldest = window.popleft()',
            stateSummary: 'Popped: 21.8 | Time Complexity: O(1)'
          }
        ],
        quiz: [
          {
            question: 'What is the time complexity of list.pop(0) on a Python list of N elements?',
            options: [
              'O(N), because all remaining elements must shift left by one slot in the contiguous pointer array.',
              'O(1) constant time.',
              'O(log N).',
              'O(N^2).'
            ],
            correctIndex: 0,
            explanation: 'Because Python lists are contiguous C pointer arrays, removing index 0 shifts N-1 pointers down.'
          },
          {
            question: 'Which standard collection provides O(1) append/pop at BOTH the left and right ends plus automatic bounded eviction via maxlen?',
            options: [
              'collections.deque',
              'tuple',
              'set',
              'dict'
            ],
            correctIndex: 0,
            explanation: 'collections.deque (double-ended queue) supports O(1) operations at both ends and built-in sliding window capacity via maxlen.'
          },
          {
            question: 'Why does list.append() achieve O(1) amortized time even though resizing an array takes O(N)?',
            options: [
              'CPython over-allocates extra buffer capacity geometrically on each resize so reallocations occur rarely.',
              'Lists are stored as linked nodes on disk.',
              'append() overwrites index 0.',
              'Lists never resize.'
            ],
            correctIndex: 0,
            explanation: 'Geometric over-allocation ensures the total copy work across N appends averages out to O(1) per append.'
          }
        ]
      },
      {
        id: 'py_collections_t2',
        name: 'Dictionary Hash Tables & Hashability Contract',
        desc: 'How CPython compact dicts preserve insertion order in O(1), open addressing collisions, and why keys must be hashable.',
        theory: `### Inside Python's Compact Hash Table (\`dict\`)
Dictionaries (\`dict\`) and sets (\`set\`) are Python's fastest workhorse data structures, delivering **O(1) average lookup, insert, and delete**.

#### Modern Compact Dict Layout (Python 3.7+)
Prior to Python 3.6, dicts stored sparse arrays of \`(hash, key, value)\` wasting ~33% RAM and scrambling order. Modern CPython splits a dict into two arrays:
1. **Dense Entries Array**: Stores \`(hash, key*, val*)\` compactly in exact insertion order (preserving order officially!).
2. **Sparse Indices Table**: Stores tiny integer indices pointing into the dense array, cutting memory usage by ~20–25%.

#### The Hashability Contract
Only **immutable** objects whose \`__hash__()\` never changes over their lifetime (e.g., \`int\`, \`str\`, \`tuple\` of immutables) can be \`dict\` keys or \`set\` elements. Mutable \`list\` and \`dict\` raise \`TypeError: unhashable type\` because mutating a key after insertion would lose it in the wrong hash bucket!`,
        code: `from collections import defaultdict

# O(1) hash map of STM32 peripheral base addresses
peripherals = {
    "GPIOA": 0x40020000,
    "GPIOB": 0x40020400,
    "USART2": 0x40004400,
}

# Insertion order is strictly preserved since Python 3.7+
for name, base_addr in peripherals.items():
    print(f"{name:8s} -> {hex(base_addr)} (hash={hash(name)})")

# defaultdict avoids KeyError boilerplate when grouping telemetry logs
grouped_errors = defaultdict(list)
grouped_errors["I2C"].append("NACK @ 0x76")
grouped_errors["I2C"].append("Bus Timeout")
print(dict(grouped_errors))`,
        simulationSpec: [
          {
            title: '1. Compute Key Hash & Mask Bucket Index',
            description: 'Lookup peripherals["USART2"] computes hash("USART2") & (table_size - 1) to probe sparse index slot.',
            highlightCode: 'idx = hash("USART2") & mask',
            stateSummary: 'Lookup Steps: 1 Hash Probe | Complexity: O(1)'
          },
          {
            title: '2. Follow Dense Entry Pointer',
            description: 'Sparse index points directly to entry #2 in dense array preserving exact insertion order [GPIOA, GPIOB, USART2].',
            highlightCode: 'entries[2] -> ("USART2", 0x40004400)',
            stateSummary: 'Order Preserved: Yes | RAM Saved: ~25% Compact Layout'
          },
          {
            title: '3. Verify Equality on Hash Match',
            description: 'CPython checks key == target (or identical pointer) to guard against rare hash collisions.',
            highlightCode: 'if entry.key == "USART2": return entry.val',
            stateSummary: 'Returned Value: 0x40004400'
          },
          {
            title: '4. defaultdict Auto-Initializes Missing Keys',
            description: 'Accessing missing key "I2C" invokes list() factory automatically without raising KeyError.',
            highlightCode: 'grouped_errors["I2C"].append(...)',
            stateSummary: 'grouped_errors["I2C"]: 2 Error Logs'
          }
        ],
        quiz: [
          {
            question: 'Why does Python forbid using a list as a dictionary key (e.g., {[1, 2]: "ok"})?',
            options: [
              'Lists are mutable; if their contents changed after insertion, their hash bucket would no longer match, breaking lookups.',
              'Lists can only hold strings.',
              'Dictionary keys must be smaller than 4 bytes.',
              'Lists do not support the len() function.'
            ],
            correctIndex: 0,
            explanation: 'Hash table correctness requires a key’s hash and equality to remain invariant while stored in the dictionary.'
          },
          {
            question: 'What is the average time complexity of checking `key in my_dict` or `item in my_set` vs. `item in my_list`?',
            options: [
              'O(1) for dict/set via hash lookup, compared to O(N) linear scan for list.',
              'O(N) for both.',
              'O(log N) for dict and O(1) for list.',
              'O(N^2) for set.'
            ],
            correctIndex: 0,
            explanation: 'Hash tables compute the bucket index directly in O(1), whereas lists must scan elements sequentially.'
          },
          {
            question: 'Since Python 3.7, what guarantee does the language specification make about dictionary iteration order?',
            options: [
              'Dictionaries strictly preserve key insertion order.',
              'Dictionaries sort keys alphabetically.',
              'Dictionaries randomize key order on every read.',
              'Keys are ordered by memory address.'
            ],
            correctIndex: 0,
            explanation: 'Insertion-order preservation became an official Python language guarantee starting in Python 3.7.'
          }
        ]
      },
      {
        id: 'py_collections_t3',
        name: 'Comprehensions vs. Lazy Generator Expressions',
        desc: 'Replacing verbose loops with fast comprehensions and streaming gigabyte logs in constant O(1) RAM via yield.',
        theory: `### Eager Comprehensions vs. Lazy Generators
Compare these two nearly identical expressions:
* **List Comprehension \`[x * 2 for x in range(1_000_000)]\`**: Allocates **all 1,000,000 objects** in RAM immediately (~8–40 MB!).
* **Generator Expression \`(x * 2 for x in range(1_000_000))\`**: Allocates **only ~200 bytes**! It computes the next value **lazily on demand** whenever \`next()\` or a \`for\` loop requests it.

#### Custom Generators with \`yield\`
When parsing a 4 GB UART or CSV log file, a generator function using \`yield\` suspends its local stack frame between items—processing millions of lines in **O(1) constant RAM**!`,
        code: `# Eager list comprehension (builds full list in RAM)
adc_mv = [round(raw * 3300 / 4095, 1) for raw in (1024, 2048, 4095)]

# Lazy generator function (O(1) RAM even on millions of sensor rows!)
def stream_overvoltage_alerts(samples, limit_mv=3000.0):
    for idx, raw in enumerate(samples):
        mv = raw * 3300.0 / 4095.0
        if mv > limit_mv:
            yield (idx, round(mv, 2)) # Suspends execution here until next()

alerts = stream_overvoltage_alerts([1200, 3900, 2100, 4050])
print("First alert:", next(alerts))
print("Remaining alerts:", list(alerts))`,
        simulationSpec: [
          {
            title: '1. Calling Generator Returns Suspended Frame',
            description: 'stream_overvoltage_alerts() does NOT execute body immediately; it returns a generator iterator in O(1) RAM.',
            highlightCode: 'alerts = stream_overvoltage_alerts(...)',
            stateSummary: 'RAM Allocated: ~224 bytes | Body Executed: 0 lines'
          },
          {
            title: '2. First next() Advances to First Yield',
            description: 'idx=0 (1200 -> 967 mV) skipped; idx=1 (3900 -> 3142.86 mV) hits yield and pauses frame state.',
            highlightCode: 'yield (idx, round(mv, 2))',
            stateSummary: 'Yielded: (1, 3142.86) | Frame Preserved at idx=1'
          },
          {
            title: '3. Subsequent Consumption Resumes Exactly Where Paused',
            description: 'list(alerts) resumes loop at idx=2, skips 2100, yields (3, 3263.74), and raises StopIteration cleanly.',
            highlightCode: 'list(alerts)',
            stateSummary: 'Yielded: [(3, 3263.74)] | StopIteration Reached'
          },
          {
            title: '4. Constant Memory Footprint Confirmed',
            description: 'Whether streaming 4 items or 40 million rows, generator holds only 1 current row in memory at a time.',
            highlightCode: '// Peak RAM: O(1) Constant',
            stateSummary: 'Memory Efficiency: 99.9% Saved vs. Full List'
          }
        ],
        quiz: [
          {
            question: 'What is the primary memory advantage of `(x*x for x in range(10_000_000))` over `[x*x for x in range(10_000_000)]`?',
            options: [
              'The generator expression computes one value lazily at a time using O(1) memory instead of storing 10 million integers in RAM.',
              'The generator automatically runs across 16 CPU cores.',
              'Tuples are stored on the GPU.',
              'List comprehensions cannot iterate over range().'
            ],
            correctIndex: 0,
            explanation: 'Parentheses create a lazy generator object that yields items on demand without materializing the entire sequence in memory.'
          },
          {
            question: 'What happens to a generator after you iterate through all its yielded values once?',
            options: [
              'It is exhausted and raises StopIteration on future next() calls; you must call the generator function again to re-iterate.',
              'It automatically rewinds back to the start.',
              'It converts itself into a list.',
              'It deletes the Python file.'
            ],
            correctIndex: 0,
            explanation: 'Generators are single-pass iterators; once StopIteration is raised, they remain exhausted.'
          },
          {
            question: 'What does the `yield` keyword do inside a Python function?',
            options: [
              'Emits a value to the caller and freezes the function’s local variables and instruction pointer until the next value is requested.',
              'Terminates the entire Python interpreter.',
              'Forces immediate garbage collection.',
              'Converts the function into an operating system thread.'
            ],
            correctIndex: 0,
            explanation: 'yield turns a function into a resumable generator state machine.'
          }
        ]
      }
    ]
  },
  {
    id: 'py_functions_oop',
    number: 3,
    name: 'Scopes, Decorators & OOP Internals',
    summary: 'LEGB scope resolution, closures, @functools.wraps decorators, MRO inheritance, and __slots__ memory tuning.',
    topics: [
      {
        id: 'py_functions_oop_t1',
        name: 'LEGB Scope Resolution, Closures & Decorators',
        desc: 'How Python resolves names (Local -> Enclosing -> Global -> Builtin) and builds reusable @decorators.',
        theory: `### LEGB Rule & Higher-Order Decorators
When Python looks up a variable name, it searches four scopes strictly in **LEGB** order:
1. **L (Local)**: Names assigned inside the current function.
2. **E (Enclosing)**: Names in outer nested functions (captured as **closures** in \`__closure__\`).
3. **G (Global)**: Module-level definitions.
4. **B (Built-in)**: \`len\`, \`print\`, \`ValueError\`, etc.

#### Writing Production Decorators Properly
A **Decorator** wraps a target function to add timing, retries, caching, or auth checks without altering the target's code.
* **Always apply \`@functools.wraps(func)\`** inside your decorator! Without it, the wrapped function loses its original \`__name__\`, \`__doc__\`, and type metadata.`,
        code: `import functools
import time

def profile_timing(func):
    @functools.wraps(func) # Preserves original func.__name__ & __doc__!
    def wrapper(*args, **kwargs):
        t0 = time.perf_counter()
        result = func(*args, **kwargs)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        print(f"[PROFILE] {func.__name__}() took {elapsed_ms:.3f} ms")
        return result
    return wrapper

@profile_timing
def calibrate_sensor(samples: int) -> float:
    """Computes average baseline offset."""
    return sum(range(samples)) / max(samples, 1)

print(calibrate_sensor(50000), "| name:", calibrate_sensor.__name__)`,
        simulationSpec: [
          {
            title: '1. Decorator Executes at Function Definition Time',
            description: '@profile_timing passes calibrate_sensor into wrapper factory and binds calibrate_sensor = wrapper.',
            highlightCode: '@profile_timing',
            stateSummary: 'Closure Captures: func = calibrate_sensor'
          },
          {
            title: '2. @functools.wraps Copies Metadata',
            description: 'wrapper.__name__ becomes "calibrate_sensor" and __doc__ is preserved for debuggers and FastAPI/Sphinx.',
            highlightCode: '@functools.wraps(func)',
            stateSummary: '__name__: "calibrate_sensor" | __wrapped__: Original'
          },
          {
            title: '3. Invocation Routes Through wrapper(*args, **kwargs)',
            description: 'Calling calibrate_sensor(50000) records perf_counter() t0, calls original func, and computes elapsed ms.',
            highlightCode: 'result = func(*args, **kwargs)',
            stateSummary: 'Execution Delegated | Timing Measured'
          },
          {
            title: '4. Return Original Result Transparently',
            description: 'Logs "[PROFILE] calibrate_sensor() took 1.24 ms" and returns numeric result untouched.',
            highlightCode: 'return result',
            stateSummary: 'Return Value Preserved | Zero Side Effects'
          }
        ],
        quiz: [
          {
            question: 'What does Python’s LEGB scope resolution order stand for?',
            options: [
              'Local -> Enclosing -> Global -> Built-in.',
              'Linear -> External -> Generic -> Binary.',
              'Loop -> Exception -> Generator -> Bytecode.',
              'List -> Enum -> Graph -> Bytes.'
            ],
            correctIndex: 0,
            explanation: 'Python resolves identifiers starting at the innermost Local scope, then Enclosing closures, Module Globals, and finally Built-ins.'
          },
          {
            question: 'Why should every Python decorator wrap its inner function with @functools.wraps(func)?',
            options: [
              'To preserve the decorated function’s original __name__, __doc__, and signature metadata instead of overwriting them with "wrapper".',
              'To make the function run on a separate thread.',
              'To bypass Python syntax checking.',
              'Because Python raises a SyntaxError without it.'
            ],
            correctIndex: 0,
            explanation: 'Without @functools.wraps, debugging tracebacks, Sphinx docs, and frameworks inspecting __name__ see "wrapper".'
          },
          {
            question: 'Which keyword lets an inner closure function rebind a variable belonging to its enclosing outer function?',
            options: [
              'nonlocal',
              'extern',
              'static',
              'super'
            ],
            correctIndex: 0,
            explanation: 'nonlocal tells Python to bind assignments to the enclosing function’s scope rather than creating a new local variable.'
          }
        ]
      },
      {
        id: 'py_functions_oop_t2',
        name: 'Context Managers (__enter__ / __exit__) & File I/O',
        desc: 'Guaranteeing deterministic cleanup of hardware serial ports, locks, and files even when exceptions occur.',
        theory: `### Deterministic Resource Cleanup with Context Managers
Opening a serial port, file handle, or mutex and forgetting \`close()\` because an exception jumped out halfway causes leaked file descriptors and locked hardware!

#### The Context Manager Protocol
Any class implementing \`__enter__(self)\` and \`__exit__(self, exc_type, exc_val, exc_tb)\` (or a generator decorated with \`@contextlib.contextmanager\`) works with \`with ...\`:
* \`__enter__()\` acquires the resource and returns it to the \`as\` variable.
* \`__exit__()\` is **guaranteed to execute** when leaving the \`with\` block—whether normally OR via an unhandled exception or \`return\`!`,
        code: `from contextlib import contextmanager

@contextmanager
def open_spi_bus(bus_id: int):
    print(f"[ACQUIRE] Locking SPI Bus {bus_id}")
    bus = {"id": bus_id, "baud": 4_000_000}
    try:
        yield bus # Hands resource to the 'with' block body
    finally:
        # Guaranteed to run even if an exception occurs inside 'with'!
        print(f"[RELEASE] Unlocking SPI Bus {bus_id}")

with open_spi_bus(1) as spi:
    print(f"Writing frame at {spi['baud']} Hz...")`,
        simulationSpec: [
          {
            title: '1. Enter Context Manager (__enter__)',
            description: 'with open_spi_bus(1) runs setup code up to yield and binds bus dict to variable spi.',
            highlightCode: 'with open_spi_bus(1) as spi:',
            stateSummary: 'SPI Bus 1: LOCKED | Resource Bound to spi'
          },
          {
            title: '2. Execute Protected Body Block',
            description: 'Application performs SPI frame writes safely inside the with-block.',
            highlightCode: 'print(f"Writing frame at {spi[\'baud\']} Hz...")',
            stateSummary: 'Body Executing | Lock Held Exclusively'
          },
          {
            title: '3. Exit Triggers finally Cleanup (__exit__)',
            description: 'Upon leaving the indented block (even on exception), execution resumes inside finally block.',
            highlightCode: 'finally: print(f"[RELEASE] ...")',
            stateSummary: 'SPI Bus 1: UNLOCKED | Zero Descriptor Leaks'
          },
          {
            title: '4. Exception Propagation Preserved',
            description: 'If an error occurred inside the body, __exit__ cleans up first and lets the exception propagate cleanly.',
            highlightCode: '// Deterministic RAII-like cleanup in Python',
            stateSummary: 'Cleanup Guarantee: 100%'
          }
        ],
        quiz: [
          {
            question: 'What guarantee does Python’s `with` statement provide compared to calling open() and close() manually?',
            options: [
              '__exit__() is guaranteed to execute when leaving the block even if an exception or early return occurs.',
              'It runs the block asynchronously on another CPU core.',
              'It suppresses all runtime exceptions silently by default.',
              'It compresses all written files automatically.'
            ],
            correctIndex: 0,
            explanation: 'Context managers ensure teardown logic runs deterministically on any exit path, preventing resource leaks.'
          },
          {
            question: 'When writing a @contextmanager generator function, why must cleanup code be placed inside a `finally:` block after `yield`?',
            options: [
              'Because if the body of the `with` block raises an exception, Python throws that exception into the `yield` point.',
              'Because `yield` deletes all local variables.',
              'Because Python forbids `try` without `finally` in generators.',
              'To repeat the loop forever.'
            ],
            correctIndex: 0,
            explanation: 'Without try/finally around yield, an exception raised inside the `with` body would bypass cleanup lines after `yield`.'
          },
          {
            question: 'Which two dunder methods must a class implement to be usable directly with Python’s `with` statement?',
            options: [
              '__enter__ and __exit__',
              '__init__ and __del__',
              '__iter__ and __next__',
              '__getattr__ and __setattr__'
            ],
            correctIndex: 0,
            explanation: 'The context management protocol is defined strictly by __enter__() and __exit__().'
          }
        ]
      },
      {
        id: 'py_functions_oop_t3',
        name: 'OOP Inheritance, C3 MRO & __slots__ Memory Optimization',
        desc: 'Resolving diamond inheritance with super()/MRO and cutting class instance RAM by 60% using __slots__.',
        theory: `### Multiple Inheritance (MRO) & \`__slots__\`
#### 1. C3 Linearization & \`super()\`
When a class inherits from multiple mixins (\`class SensorNode(LoggerMixin, BleMixin)\`), Python uses the **C3 Linearization Method Resolution Order (MRO)**—inspectable via \`SensorNode.__mro__\`—so every base class in a diamond hierarchy runs **at most once** when cooperative \`super()\` is used!

#### 2. Cutting Instance Memory with \`__slots__\`
By default, every Python object allocates a **per-instance dictionary (\`__dict__\`)**, costing ~104–240 extra bytes *per object*! If you instantiate 500,000 \`Packet\` or \`Point3D\` objects, that wastes tens of megabytes.
Defining \`__slots__ = ('x', 'y', 'z')\` replaces \`__dict__\` with a fixed C struct pointer array inside the object—cutting RAM by **50–65%** and speeding up attribute access!`,
        code: `class SensorPacket:
    # Eliminates per-instance __dict__ -> huge RAM savings for 100k+ objects!
    __slots__ = ("node_id", "voltage", "timestamp")

    def __init__(self, node_id: int, voltage: float, timestamp: float):
        self.node_id = node_id
        self.voltage = voltage
        self.timestamp = timestamp

pkt = SensorPacket(101, 3.28, 170000.5)
print(f"Node {pkt.node_id}: {pkt.voltage} V | has __dict__? {hasattr(pkt, '__dict__')}")`,
        simulationSpec: [
          {
            title: '1. Class Compiled with Fixed __slots__ Descriptors',
            description: 'Python generates C member descriptors at fixed byte offsets for node_id, voltage, timestamp.',
            highlightCode: '__slots__ = ("node_id", "voltage", "timestamp")',
            stateSummary: 'Per-Instance __dict__: Disabled | Layout: Fixed Struct Slots'
          },
          {
            title: '2. Instantiate SensorPacket Without Hash Table',
            description: 'SensorPacket(101, 3.28, ...) allocates compact object (~56 bytes instead of ~168 bytes).',
            highlightCode: 'pkt = SensorPacket(101, 3.28, 170000.5)',
            stateSummary: 'RAM Saved per Object: ~66% | Fast Direct Slot Offset'
          },
          {
            title: '3. Prevent Accidental Dynamic Attribute Typos',
            description: 'Assigning pkt.voltge = 5 (typo) raises AttributeError immediately instead of silently adding a key.',
            highlightCode: '// Attribute typo caught by fixed __slots__',
            stateSummary: 'Schema Safety: Strict | No Hidden __dict__ Overhead'
          },
          {
            title: '4. Inspect C3 MRO Order on Subclasses',
            description: 'For multi-mixin subclasses, Class.__mro__ yields deterministic left-to-right base traversal.',
            highlightCode: 'hasattr(pkt, "__dict__") == False',
            stateSummary: 'Memory & Lookup Optimized'
          }
        ],
        quiz: [
          {
            question: 'How does defining __slots__ on a Python class reduce memory usage across thousands of instances?',
            options: [
              'It omits the per-instance __dict__ hash table and stores attributes in fixed pointer slots.',
              'It stores instances on disk instead of RAM.',
              'It converts all floats into 8-bit integers.',
              'It disables garbage collection.'
            ],
            correctIndex: 0,
            explanation: 'Removing the dynamic __dict__ dictionary per object saves significant memory and speeds up attribute reads.'
          },
          {
            question: 'What happens if you try to assign an undeclared attribute (e.g., obj.extra = 1) on an instance of a class using __slots__?',
            options: [
              'Python raises an AttributeError because there is no __dict__ to hold arbitrary new attributes.',
              'Python adds it to __slots__ dynamically.',
              'The value is silently discarded.',
              'It modifies the global scope.'
            ],
            correctIndex: 0,
            explanation: 'Without __dict__ (unless included in __slots__), instances are restricted strictly to the declared slot names.'
          },
          {
            question: 'What algorithm does Python use to determine super() lookup order in multiple inheritance?',
            options: [
              'C3 Linearization (Method Resolution Order / __mro__).',
              'Random selection.',
              'Alphabetical class-name sorting.',
              'Reverse creation order.'
            ],
            correctIndex: 0,
            explanation: 'Python’s C3 linearization guarantees monotonic, predictable base-class ordering even in diamond inheritance graphs.'
          }
        ]
      }
    ]
  },
  {
    id: 'py_concurrency_sci',
    number: 4,
    name: 'Concurrency (GIL, Asyncio) & Scientific Stack',
    summary: 'Understanding the Global Interpreter Lock, ThreadPool vs. ProcessPool, asyncio event loops, and NumPy vectorization.',
    topics: [
      {
        id: 'py_concurrency_t1',
        name: 'The GIL, Multithreading vs. Multiprocessing',
        desc: 'Why CPU-bound Python threads serialize on the GIL while I/O-bound threads and ProcessPoolExecutor scale.',
        theory: `### The Global Interpreter Lock (GIL) Demystified
In standard CPython, the **GIL** is a mutex ensuring **only one thread executes Python bytecode at a time** (protecting \`ob_refcnt\` from multi-core race conditions).

#### Choosing the Right Concurrency Tool
* **I/O-Bound Tasks** (HTTP requests, serial ports, database queries): Use **\`threading\` / \`ThreadPoolExecutor\`** or **\`asyncio\`**. While a thread waits on socket/file I/O, CPython **releases the GIL**, allowing other threads to run concurrently!
* **CPU-Bound Pure Python Tasks** (image processing loops, cryptography, brute-force math): Threads compete on the GIL and run *no faster* than 1 core! Use **\`multiprocessing.ProcessPoolExecutor\`** to spawn separate OS processes, each with its own Python interpreter and GIL across every CPU core!`,
        code: `from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor

def check_device_ping(ip: str) -> str:
    # Simulated I/O wait (GIL released by OS socket calls!)
    return f"{ip}: OK"

def cpu_heavy_hash(n: int) -> int:
    return sum(i * i for i in range(n))

if __name__ == "__main__":
    # 1. I/O-Bound: ThreadPoolExecutor scales cleanly
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(check_device_ping, ["10.0.0.1", "10.0.0.2"]))

    # 2. CPU-Bound: ProcessPoolExecutor bypasses GIL across true CPU cores
    with ProcessPoolExecutor() as proc_pool:
        sums = list(proc_pool.map(cpu_heavy_hash, [100_000, 100_000]))
    print(results, sums)`,
        simulationSpec: [
          {
            title: '1. ThreadPoolExecutor Spawns Worker Threads',
            description: '4 threads share one CPython process and one GIL; ideal for concurrent network/serial I/O waits.',
            highlightCode: 'ThreadPoolExecutor(max_workers=4)',
            stateSummary: 'Processes: 1 | Threads: 4 | GIL Released During I/O'
          },
          {
            title: '2. Why Pure CPU Threads Stall on GIL',
            description: 'Only one thread holds the GIL per 5 ms switch interval when executing Python bytecode loops.',
            highlightCode: '// Pure Python CPU loops serialize under GIL',
            stateSummary: 'Effective Cores (Threading CPU): 1 Core'
          },
          {
            title: '3. ProcessPoolExecutor Forks Independent Interpreters',
            description: 'Spawns worker processes on separate OS cores, each owning its own private GIL and heap.',
            highlightCode: 'ProcessPoolExecutor()',
            stateSummary: 'Processes: N Cores | Parallelism: True Multi-Core'
          },
          {
            title: '4. Futures Aggregate Results Safely',
            description: 'map() collects return values via IPC queues once all worker tasks complete.',
            highlightCode: 'list(proc_pool.map(...))',
            stateSummary: 'All Futures Resolved | Clean Pool Shutdown'
          }
        ],
        quiz: [
          {
            question: 'When should you choose multiprocessing (ProcessPoolExecutor) over threading in CPython?',
            options: [
              'For CPU-bound pure Python computation so each process gets its own GIL and runs on separate CPU cores.',
              'For waiting on 100 slow HTTP sockets with tiny payloads.',
              'When you want all workers to share mutable Python objects directly without IPC.',
              'When the machine has only 1 CPU core and 64 KB RAM.'
            ],
            correctIndex: 0,
            explanation: 'Separate processes each hold an independent GIL, enabling true multi-core parallelism for CPU-heavy Python code.'
          },
          {
            question: 'Why does Python’s threading module STILL speed up I/O-bound workloads like web scraping or serial reads?',
            options: [
              'CPython releases the GIL while a thread blocks inside OS socket, file, or sleep system calls.',
              'I/O operations bypass the operating system.',
              'Threads automatically switch to C++.',
              'The GIL only applies to integer math.'
            ],
            correctIndex: 0,
            explanation: 'Because CPython drops the GIL around blocking OS I/O calls, other threads execute Python code while waiting on I/O.'
          },
          {
            question: 'What primary purpose does the CPython GIL serve internally?',
            options: [
              'Protects CPython’s internal reference counts (ob_refcnt) and memory structures from multi-threaded corruption.',
              'Increases disk read speeds.',
              'Prevents syntax errors.',
              'Limits memory to 4 MB.'
            ],
            correctIndex: 0,
            explanation: 'The GIL prevents concurrent threads from racing on PyObject reference count increments/decrements.'
          }
        ]
      },
      {
        id: 'py_concurrency_t2',
        name: 'Asynchronous Event Loops with asyncio (async / await)',
        desc: 'Managing thousands of concurrent network connections on a single thread via cooperative coroutines.',
        theory: `### Single-Threaded Cooperative Concurrency (\`asyncio\`)
OS threads cost ~1–8 MB of stack RAM each and incur kernel context-switch overhead. **\`asyncio\`** solves massive I/O concurrency (thousands of WebSockets, MQTT clients, or API polls) on **one single thread** using a cooperative **Event Loop**:
* An \`async def\` function returns a **coroutine** (tiny ~few hundred bytes).
* Calling \`await asyncio.sleep(...)\` or \`await reader.read()\` **yields control back to the Event Loop**, which immediately runs other ready coroutines while waiting!
* **Golden Rule**: Never call blocking \`time.sleep()\` or synchronous \`requests.get()\` inside \`async def\`—it freezes the entire event loop! Always use \`await asyncio.sleep()\` or \`asyncio.to_thread()\`.`,
        code: `import asyncio

async def poll_sensor(node_id: int, delay_s: float) -> str:
    print(f"[Node {node_id}] Sending request...")
    await asyncio.sleep(delay_s) # Yields to event loop (non-blocking!)
    return f"Node {node_id}: 24.5 C"

async def main():
    # Runs all 3 sensor waits concurrently on ONE thread (~0.3s total, not 0.9s!)
    results = await asyncio.gather(
        poll_sensor(1, 0.3),
        poll_sensor(2, 0.2),
        poll_sensor(3, 0.3),
    )
    print("Batch completed:", results)

asyncio.run(main())`,
        simulationSpec: [
          {
            title: '1. Event Loop Schedules 3 Tasks Simultaneously',
            description: 'asyncio.gather() wraps 3 coroutines as Tasks inside the single-threaded event loop.',
            highlightCode: 'await asyncio.gather(poll_sensor(1), ...)',
            stateSummary: 'Thread Count: 1 | Active Coroutines: 3'
          },
          {
            title: '2. Coroutines Yield at await asyncio.sleep()',
            description: 'Node 1 prints and hits await -> suspends immediately so Node 2 and Node 3 start at t=0.00s.',
            highlightCode: 'await asyncio.sleep(delay_s)',
            stateSummary: 't = 0.00s: All 3 Requests Dispatched Concurrently'
          },
          {
            title: '3. Node 2 Timer Fires First at 0.2s',
            description: 'Event loop wakes Node 2 coroutine to return its string while Nodes 1 & 3 finish at 0.3s.',
            highlightCode: 'return f"Node {node_id}: 24.5 C"',
            stateSummary: 't = 0.20s: Node 2 Done | t = 0.30s: Nodes 1 & 3 Done'
          },
          {
            title: '4. Total Runtime Equals Slowest Task (0.3s)',
            description: 'All 3 finished in ~0.3s instead of 0.8s sequential, with zero OS thread switching.',
            highlightCode: 'asyncio.run(main())',
            stateSummary: 'Speedup: 2.6x | Thread Overhead: 0 Extra Threads'
          }
        ],
        quiz: [
          {
            question: 'What happens if you call synchronous time.sleep(5) inside an `async def` coroutine instead of `await asyncio.sleep(5)`?',
            options: [
              'It blocks the entire single-threaded event loop for 5 seconds, freezing all other concurrent coroutines.',
              'asyncio automatically converts time.sleep() into a non-blocking coroutine.',
              'Python spawns a new CPU thread automatically.',
              'Nothing; both behave identically.'
            ],
            correctIndex: 0,
            explanation: 'time.sleep() blocks the OS thread without yielding to the event loop, stalling every other scheduled task.'
          },
          {
            question: 'How does asyncio.gather(task1, task2, task3) execute multiple I/O tasks?',
            options: [
              'Concurrently on a single thread, switching between tasks whenever one hits an `await` suspension point.',
              'Strictly one after another sequentially.',
              'By compiling Python into Verilog.',
              'Only on Windows.'
            ],
            correctIndex: 0,
            explanation: 'asyncio.gather() schedules all awaitables concurrently on the event loop and collects their results.'
          },
          {
            question: 'If you must call an old synchronous blocking library inside an async application, what should you wrap it with?',
            options: [
              'await asyncio.to_thread(blocking_func)',
              'del blocking_func',
              'global blocking_func',
              'lambda: blocking_func'
            ],
            correctIndex: 0,
            explanation: 'asyncio.to_thread() offloads synchronous blocking calls to a background thread pool without freezing the event loop.'
          }
        ]
      },
      {
        id: 'py_concurrency_t3',
        name: 'NumPy Vectorization & Broadcasting Internals',
        desc: 'Why vectorized NumPy arrays run 50–100× faster than Python for-loops using contiguous C buffers and SIMD.',
        theory: `### Why NumPy Crushes Python \`for\` Loops
Summing two 1,000,000-element Python \`list\`s in a \`for\` loop executes 1,000,000 Python bytecode type checks, pointer dereferences, and heap allocations!

#### Contiguous C Buffers + SIMD Vectorization
* A **NumPy \`ndarray\`** stores homogeneous raw C primitives (\`float64\` or \`int32\`) in **one contiguous memory block**.
* Operations like \`adc_volts = raw_counts * (3.3 / 4095.0)\` execute inside pre-compiled **C/SIMD (AVX/NEON) loops** with **zero Python interpreter overhead**—typically **50× to 100× faster** and **4–10× less RAM**!
* **Broadcasting** automatically stretches compatible smaller shapes (e.g., adding a 1D sensor calibration offset vector to every row of a 2D matrix) without copying memory!`,
        code: `import numpy as np

# 2D matrix of 3 sensors x 4 time samples (contiguous float32 C array)
raw_adc = np.array([
    [1024, 2048, 3072, 4095],
    [ 512, 1024, 1536, 2048],
    [2000, 2100, 2200, 2300],
], dtype=np.float32)

# Vectorized conversion + Broadcasting per-channel offset (shape 3x1)!
offsets_v = np.array([[0.02], [-0.01], [0.05]], dtype=np.float32)
volts = raw_adc * (3.3 / 4095.0) + offsets_v

print("Calibrated Matrix (V):\\n", np.round(volts, 3))
print("Mean per sensor:", np.round(volts.mean(axis=1), 3))`,
        simulationSpec: [
          {
            title: '1. Allocate Contiguous float32 Buffer',
            description: 'raw_adc stores 12 raw 4-byte IEEE-754 floats (48 bytes total) sequentially in memory—zero PyObject wrappers.',
            highlightCode: 'dtype=np.float32 // 3x4 contiguous block',
            stateSummary: 'Shape: (3, 4) | Strides: (16, 4) | RAM: 48 Bytes'
          },
          {
            title: '2. SIMD Vector Multiply Without Python Loop',
            description: 'raw_adc * (3.3 / 4095.0) runs a tight C SIMD loop multiplying 4–8 floats per CPU instruction.',
            highlightCode: 'raw_adc * (3.3 / 4095.0)',
            stateSummary: 'Interpreter Bytecode Checks: 0 | SIMD Active'
          },
          {
            title: '3. Broadcast (3, 1) Offsets Across (3, 4) Columns',
            description: 'NumPy virtualizes stride 0 along axis 1 so offsets_v adds to every column with zero extra RAM copy.',
            highlightCode: '+ offsets_v // Broadcasting (3,1) -> (3,4)',
            stateSummary: 'Extra Memory Copied: 0 Bytes | Broadcasting Applied'
          },
          {
            title: '4. Fast Axis Reduction (.mean(axis=1))',
            description: 'Computes average voltage for each of the 3 sensor channels in native C.',
            highlightCode: 'volts.mean(axis=1)',
            stateSummary: 'Channel Means Computed | 50x-100x Faster than Loops'
          }
        ],
        quiz: [
          {
            question: 'Why are NumPy vectorized array operations dramatically faster than Python list for-loops?',
            options: [
              'NumPy stores homogeneous C primitives contiguously and runs loops in compiled C/SIMD without per-element Python type checks.',
              'NumPy runs on a remote cloud server.',
              'Python lists store numbers as text strings.',
              'NumPy skips floating-point precision completely.'
            ],
            correctIndex: 0,
            explanation: 'Contiguous typed memory avoids PyObject boxing and lets compiled C/SIMD instructions process elements directly.'
          },
          {
            question: 'What is NumPy "broadcasting"?',
            options: [
              'Automatically matching arrays of different but compatible shapes during arithmetic without duplicating memory.',
              'Sending arrays over UDP Wi-Fi packets.',
              'Converting all ints to strings.',
              'Printing arrays to stdout.'
            ],
            correctIndex: 0,
            explanation: 'Broadcasting stretches length-1 or missing dimensions virtually using zero-stride indexing.'
          },
          {
            question: 'In a 2D NumPy matrix of shape (rows=3, cols=4), what does `matrix.mean(axis=1)` compute?',
            options: [
              'The mean across columns for each row, returning 3 values.',
              'The mean across rows for each column, returning 4 values.',
              'A single global scalar mean.',
              'The transpose of the matrix.'
            ],
            correctIndex: 0,
            explanation: 'axis=1 collapses the column dimension (length 4), yielding one average per row (shape 3).'
          }
        ]
      }
    ]
  }
];
