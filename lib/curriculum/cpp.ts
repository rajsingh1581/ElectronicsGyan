import { CurriculumChapter } from './types';

export const CPP_CURRICULUM: CurriculumChapter[] = [
  {
    id: 'cpp_raii_memory',
    number: 1,
    name: 'RAII, References & Smart Pointers',
    summary: 'Zero-leak RAII scope guards, references vs. pointers, unique_ptr/shared_ptr/weak_ptr, and the Rule of Five.',
    topics: [
      {
        id: 'cpp_raii_memory_t1',
        name: 'RAII (Resource Acquisition Is Initialization) & Scope Guards',
        desc: 'Binding mutex locks, file handles, and hardware pins to C++ stack object lifetimes so leaks become impossible.',
        theory: `### The Single Most Important Idiom in Modern C++: RAII
In C, if a function locks a mutex or opens a file and returns early on an error path, forgetting \`unlock()\` or \`close()\` causes deadlocks and leaks.

#### How **RAII** Eliminates Resource Leaks Forever
In C++, stack-allocated objects have **deterministic destructors (\`~ClassName()\`)** guaranteed to run the moment execution leaves the enclosing \`{ ... }\` scope—whether normally, via early \`return\`, OR via an exception!
* **Constructor** acquires the resource (lock mutex, assert SPI CS pin, open socket).
* **Destructor** releases the resource automatically.
* Standard examples: \`std::lock_guard<std::mutex>\`, \`std::unique_ptr\`, \`std::fstream\`.`,
        code: `#include <iostream>
#include <string>

class SpiChipSelectGuard {
    int _csPin;
public:
    explicit SpiChipSelectGuard(int pin) : _csPin(pin) {
        std::cout << "[RAII] Asserting CS LOW on pin " << _csPin << "\\n";
    }
    ~SpiChipSelectGuard() {
        // Runs deterministically on normal exit, early return, OR exception!
        std::cout << "[RAII] Deasserting CS HIGH on pin " << _csPin << "\\n";
    }
    // Non-copyable so two guards never double-release the same pin!
    SpiChipSelectGuard(const SpiChipSelectGuard&) = delete;
    SpiChipSelectGuard& operator=(const SpiChipSelectGuard&) = delete;
};

void transfer_sensor_frame(bool abortEarly) {
    SpiChipSelectGuard cs(10);
    if (abortEarly) return; // CS pin STILL returns HIGH automatically!
    std::cout << "Clocking SPI data bytes...\\n";
}

int main() {
    transfer_sensor_frame(true);
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Construct Stack Guard & Assert CS LOW',
            description: 'SpiChipSelectGuard cs(10) runs constructor on entry, driving CS pin LOW cleanly.',
            highlightCode: 'SpiChipSelectGuard cs(10);',
            stateSummary: 'CS Pin 10: LOW (Active) | Scope Depth: 1'
          },
          {
            title: '2. Early Return Triggered Mid-Function',
            description: 'abortEarly == true executes return immediately without reaching bottom of function.',
            highlightCode: 'if (abortEarly) return;',
            stateSummary: 'Unwinding Stack Frame of transfer_sensor_frame()'
          },
          {
            title: '3. Compiler Inserts Destructor Automatically',
            description: 'Before stack frame pops, ~SpiChipSelectGuard() runs deterministically and drives CS HIGH.',
            highlightCode: '~SpiChipSelectGuard()',
            stateSummary: 'CS Pin 10: HIGH (Released!) | Zero Forgotten Unlocks'
          },
          {
            title: '4. Copy Deleted for Ownership Safety',
            description: '= delete prevents accidental copying of the guard handle.',
            highlightCode: 'SpiChipSelectGuard(const SpiChipSelectGuard&) = delete;',
            stateSummary: 'Resource Safety: Compile-Time Enforced'
          }
        ],
        quiz: [
          {
            question: 'What does RAII (Resource Acquisition Is Initialization) guarantee in C++?',
            options: [
              'Resources acquired in an object’s constructor are deterministically released in its destructor whenever the object leaves scope—even on early return or exception.',
              'All objects are garbage collected lazily every 5 seconds.',
              'Heap memory is never freed until reboot.',
              'Constructors run after main() returns.'
            ],
            correctIndex: 0,
            explanation: 'C++ deterministic stack unwinding guarantees destructors run on every exit path from a lexical scope.'
          },
          {
            question: 'Why should an RAII guard class (like std::lock_guard or SpiChipSelectGuard) delete its copy constructor and copy assignment?',
            options: [
              'So two copies do not accidentally unlock or release the exact same resource twice.',
              'Because C++ forbids copying classes containing integers.',
              'To force allocation on the heap.',
              'To disable the destructor.'
            ],
            correctIndex: 0,
            explanation: 'Unique resource guards represent single ownership; deleting copy operations prevents double-release bugs at compile time.'
          },
          {
            question: 'Which standard C++17 utility provides RAII locking for a std::mutex?',
            options: [
              'std::lock_guard / std::scoped_lock',
              'std::malloc_guard',
              'std::vector',
              'std::printf'
            ],
            correctIndex: 0,
            explanation: 'std::lock_guard and std::scoped_lock acquire the mutex in the constructor and unlock it automatically on scope exit.'
          }
        ]
      },
      {
        id: 'cpp_raii_memory_t2',
        name: 'Smart Pointers: unique_ptr, shared_ptr & weak_ptr',
        desc: 'Replacing raw new/delete with zero-overhead unique_ptr, reference-counted shared_ptr, and cycle-breaking weak_ptr.',
        theory: `### Modern C++ Ownership Without Raw \`new\`/\`delete\`
In Modern C++, writing raw \`delete\` in application logic is an anti-pattern. Instead, express ownership clearly in the type system:
* **\`std::unique_ptr<T>\`**: **Exclusive single ownership**. **Zero memory or CPU overhead** vs. a raw pointer! Cannot be copied—only moved via \`std::move()\`. Default choice 95% of the time!
* **\`std::shared_ptr<T>\`**: **Shared ownership** via an atomic thread-safe control-block reference count. Object deletes when the last \`shared_ptr\` dies. (Always create with \`std::make_shared<T>()\` to merge object + control block into 1 heap allocation!).
* **\`std::weak_ptr<T>\`**: **Non-owning observer** of a \`shared_ptr\`. Must call \`.lock()\` to safely check if the object still exists—essential to break **cyclic \`shared_ptr\` memory leaks** (e.g., parent ↔ child graphs)!`,
        code: `#include <iostream>
#include <memory>

struct TelemetryNode {
    int id;
    TelemetryNode(int i) : id(i) { std::cout << "Node " << id << " Created\\n"; }
    ~TelemetryNode() { std::cout << "Node " << id << " Destroyed\\n"; }
};

int main() {
    // 1. Zero-overhead exclusive ownership
    auto uPtr = std::make_unique<TelemetryNode>(1);
    auto movedPtr = std::move(uPtr); // uPtr is now nullptr; movedPtr owns Node 1

    // 2. Shared ownership + weak_ptr observer (zero refcount bump!)
    auto sPtr = std::make_shared<TelemetryNode>(2);
    std::weak_ptr<TelemetryNode> observer = sPtr;
    std::cout << "Shared use_count = " << sPtr.use_count() << "\\n"; // Still 1!

    if (auto locked = observer.lock()) {
        std::cout << "Observed alive Node " << locked->id << "\\n";
    }
    return 0; // Both nodes destruct automatically in reverse order!
}`,
        simulationSpec: [
          {
            title: '1. Allocate Exclusive unique_ptr via make_unique',
            description: 'uPtr owns Node 1 exclusively with size == sizeof(void*) (zero control-block overhead).',
            highlightCode: 'auto uPtr = std::make_unique<TelemetryNode>(1);',
            stateSummary: 'Owner: uPtr -> Node 1 | Extra RAM Overhead: 0 B'
          },
          {
            title: '2. Transfer Ownership via std::move()',
            description: 'std::move transfers internal pointer from uPtr to movedPtr and nulls uPtr cleanly.',
            highlightCode: 'auto movedPtr = std::move(uPtr);',
            stateSummary: 'uPtr: nullptr | Owner: movedPtr -> Node 1'
          },
          {
            title: '3. Single-Allocation make_shared + weak_ptr Observer',
            description: 'make_shared allocates Node 2 + atomic refcount block together; weak_ptr observes without incrementing strong count.',
            highlightCode: 'std::weak_ptr<TelemetryNode> observer = sPtr;',
            stateSummary: 'Strong Count: 1 | Weak Count: 1'
          },
          {
            title: '4. Deterministic Destruction on Scope Exit',
            description: 'Leaving main() drops sPtr strong count 1->0 and frees Node 2, then movedPtr frees Node 1.',
            highlightCode: '// ~TelemetryNode() runs for Node 2, then Node 1',
            stateSummary: 'Heap Leaks: 0 | Both Nodes Freed Cleanly'
          }
        ],
        quiz: [
          {
            question: 'What is the runtime memory and speed overhead of `std::unique_ptr<T>` (with default deleter) compared to a raw `T*` pointer?',
            options: [
              'Zero extra memory overhead and identical pointer dereference speed.',
              'Twice the size of a raw pointer plus a mutex.',
              'Requires a background garbage-collector thread.',
              'Allocates a 64-byte control block on every copy.'
            ],
            correctIndex: 0,
            explanation: 'unique_ptr compiles down to the exact same size as a raw pointer with deterministic inline deletion at scope exit.'
          },
          {
            question: 'How does `std::weak_ptr` prevent memory leaks in parent-child cyclic object graphs?',
            options: [
              'It holds a non-owning reference that does NOT increment the strong reference count, preventing reference cycles from staying >= 1 forever.',
              'It forces all pointers to point to NULL.',
              'It runs a mark-and-sweep garbage collector.',
              'It disables destructors.'
            ],
            correctIndex: 0,
            explanation: 'Using weak_ptr for back-pointers breaks cyclic strong ownership so objects destruct cleanly when external owners leave.'
          },
          {
            question: 'Why is `std::make_shared<T>(args)` preferred over `std::shared_ptr<T>(new T(args))`?',
            options: [
              'make_shared performs a single combined heap allocation for both the T object and the reference-count control block, improving cache locality and exception safety.',
              'make_shared returns a unique_ptr.',
              'new T() cannot invoke constructors.',
              'make_shared avoids atomic operations.'
            ],
            correctIndex: 0,
            explanation: 'Combining object and control block cuts heap allocations in half and avoids exception-safety leaks in complex expressions.'
          }
        ]
      },
      {
        id: 'cpp_raii_memory_t3',
        name: 'Move Semantics (&&), Rvalues & the Rule of Zero/Five',
        desc: 'Eliminating expensive deep copies via rvalue references (&&), std::move, and modern Rule of Zero design.',
        theory: `### Eliminating Expensive Copies with Move Semantics
Before C++11, returning a 10 MB \`std::vector\` or pushing temporary strings copied every single byte onto a new heap buffer and immediately freed the old one!

#### Lvalues vs. Rvalues & \`std::move\`
* **Lvalue**: An object with a persistent name/address (\`std::string s = "hello";\`).
* **Rvalue (\`T&&\`)**: A temporary or soon-to-be-destroyed value whose internal heap pointer can be **stolen** in **O(1)** instead of copied in O(N)!
* **Move Constructor**: Simply copies the internal heap pointer (\`data = other.data\`) and sets \`other.data = nullptr\`—**3 pointer assignments instead of a 10 MB \`memcpy()\`!**

#### The Rule of Zero vs. Rule of Five
* **Rule of Zero (Best)**: Compose classes from RAII members (\`std::vector\`, \`std::string\`, \`std::unique_ptr\`) and write **no custom destructor/copy/move** at all—the compiler generates optimal moves automatically!
* **Rule of Five**: If you manually manage a raw resource (custom destructor), explicitly define or \`= default\` / \`= delete\` all 5: Destructor, Copy Constructor, Copy Assignment, Move Constructor, Move Assignment.`,
        code: `#include <iostream>
#include <vector>
#include <utility>

class BigBuffer {
    size_t _size;
    int* _data;
public:
    explicit BigBuffer(size_t n) : _size(n), _data(new int[n]()) {}
    ~BigBuffer() { delete[] _data; }

    // 1. Copy Constructor (O(N) deep copy)
    BigBuffer(const BigBuffer& other) : _size(other._size), _data(new int[other._size]) {
        std::copy(other._data, other._data + _size, _data);
        std::cout << "[COPY] Deep copied " << _size << " ints\\n";
    }

    // 2. Move Constructor (O(1) pointer steal - noexcept unlocks vector speedups!)
    BigBuffer(BigBuffer&& other) noexcept : _size(other._size), _data(other._data) {
        other._size = 0;
        other._data = nullptr; // Leave moved-from object valid to destruct!
        std::cout << "[MOVE] Stole pointer in O(1)!\\n";
    }
};

int main() {
    std::vector<BigBuffer> vec;
    BigBuffer buf(10000);
    vec.push_back(std::move(buf)); // Invokes O(1) Move instead of O(N) Copy!
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Allocate 10,000-Int Heap Buffer',
            description: 'BigBuffer buf(10000) allocates 40 KB heap array at _data = 0x700000.',
            highlightCode: 'BigBuffer buf(10000);',
            stateSummary: 'buf._data: 0x700000 | _size: 10000'
          },
          {
            title: '2. std::move(buf) Casts Lvalue to Rvalue Ref',
            description: 'std::move performs a zero-cost compile-time cast to BigBuffer&& signaling permission to pilfer resources.',
            highlightCode: 'vec.push_back(std::move(buf));',
            stateSummary: 'Overload Selected: BigBuffer(BigBuffer&&) noexcept'
          },
          {
            title: '3. O(1) Pointer Steal Without Heap Allocation',
            description: 'Move constructor steals 0x700000 directly into vector slot and sets buf._data = nullptr.',
            highlightCode: 'other._data = nullptr;',
            stateSummary: 'Bytes Copied: 0 | Extra Heap Allocs: 0 | buf._data: nullptr'
          },
          {
            title: '4. Why noexcept Matters on Move Constructors',
            description: 'std::vector only uses move during reallocation if the move constructor is marked noexcept (strong exception guarantee).',
            highlightCode: 'BigBuffer(BigBuffer&& other) noexcept',
            stateSummary: 'Vector Reallocations: O(1) Moves Unlocked'
          }
        ],
        quiz: [
          {
            question: 'What does `std::move(x)` actually do at runtime?',
            options: [
              'Nothing by itself—it is a compile-time cast converting an lvalue into an rvalue reference (T&&) so a move constructor/assignment can be selected.',
              'It copies all bytes of x to a new heap address.',
              'It immediately deletes x.',
              'It sends x to another thread.'
            ],
            correctIndex: 0,
            explanation: 'std::move is simply static_cast<T&&>(x); the actual resource transfer happens inside the move constructor or move assignment operator.'
          },
          {
            question: 'Why is marking your move constructor `noexcept` critical when storing objects in `std::vector`?',
            options: [
              'std::vector falls back to slow O(N) copying during buffer reallocation unless the move constructor is guaranteed noexcept.',
              'C++ forbids compiling vectors without noexcept.',
              'noexcept doubles heap capacity.',
              'noexcept turns std::vector into a linked list.'
            ],
            correctIndex: 0,
            explanation: 'To preserve the strong exception guarantee on resize, std::vector moves elements only when move construction is noexcept.'
          },
          {
            question: 'What is the "Rule of Zero" in Modern C++?',
            options: [
              'Design classes using RAII wrappers (unique_ptr, vector, string) so you write zero custom destructors, copy, or move methods.',
              'Set every variable to zero.',
              'Write zero classes and use only global C structs.',
              'Never use constructors.'
            ],
            correctIndex: 0,
            explanation: 'Composing classes out of self-managing RAII members lets the compiler generate correct copy/move/destructor behavior automatically.'
          }
        ]
      }
    ]
  },
  {
    id: 'cpp_oop_stl',
    number: 2,
    name: 'Polymorphism, VTables & STL Containers',
    summary: 'Virtual dispatch internals (vptr/vtable), override/final safety, vector vs. map vs. unordered_map, and lambdas.',
    topics: [
      {
        id: 'cpp_oop_stl_t1',
        name: 'Virtual Functions, VTables & Dynamic Dispatch Cost',
        desc: 'How vptr/vtable layouts implement runtime polymorphism under the hood and why base destructors must be virtual.',
        theory: `### Under the Hood of C++ Runtime Polymorphism
When a base class declares at least one \`virtual\` method (e.g., \`virtual void sample() = 0;\` for an abstract sensor driver interface):
1. The compiler emits one static **vtable** (table of function pointers) per concrete class in Flash/RODATA.
2. Every object instance silently receives a hidden **\`vptr\`** pointer (typically at offset 0, adding 4 or 8 bytes per object) pointing to its class's vtable!
3. Calling \`sensor->sample()\` performs **one extra pointer indirection**: \`(*(sensor->vptr[0]))(sensor)\`.

#### Critical Rule: Always Make Polymorphic Base Destructors \`virtual\`!
If you hold a \`DerivedSensor\` via a \`BaseSensor*\` pointer and delete it without \`virtual ~BaseSensor()\`, **only \`~BaseSensor()\` runs**, leaking every resource owned by \`DerivedSensor\` (Undefined Behavior)! Also always write **\`override\`** on derived methods so typos fail at compile time.`,
        code: `#include <iostream>
#include <memory>

class ISensor {
public:
    // Pure virtual interface + MANDATORY virtual destructor!
    virtual ~ISensor() = default;
    virtual float readValue() const = 0;
};

class TempSensor final : public ISensor {
public:
    float readValue() const override { return 26.4f; }
};

int main() {
    std::unique_ptr<ISensor> s = std::make_unique<TempSensor>();
    std::cout << "Dynamic dispatch via vptr->vtable: " << s->readValue() << " C\\n";
    return 0; // Calls ~TempSensor() THEN ~ISensor() cleanly!
}`,
        simulationSpec: [
          {
            title: '1. Compiler Emits TempSensor VTable in .rodata',
            description: 'Static vtable holds [&TempSensor::~TempSensor, &TempSensor::readValue] with 0 per-instance Flash waste.',
            highlightCode: 'class TempSensor final : public ISensor',
            stateSummary: 'VTable Location: Flash .rodata | Instance Overhead: 1 vptr'
          },
          {
            title: '2. Object Constructed with vptr -> TempSensor VTable',
            description: 'make_unique<TempSensor>() initializes hidden vptr at offset 0 of the object to TempSensor’s vtable.',
            highlightCode: 'std::unique_ptr<ISensor> s = std::make_unique<TempSensor>();',
            stateSummary: 's->vptr == &TempSensor_vtable'
          },
          {
            title: '3. Indirect VTable Call Resolves readValue()',
            description: 's->readValue() loads vptr, indexes slot 1, and invokes TempSensor::readValue() dynamically.',
            highlightCode: 's->readValue()',
            stateSummary: 'Indirection: 1 Pointer Lookup | Returned: 26.4f'
          },
          {
            title: '4. Virtual Destructor Prevents Derived Leaks',
            description: 'Deleting through Base unique_ptr<ISensor> dispatches ~TempSensor() first via vtable slot 0.',
            highlightCode: 'virtual ~ISensor() = default;',
            stateSummary: 'Derived + Base Destructed Cleanly'
          }
        ],
        quiz: [
          {
            question: 'What happens if you delete a Derived class object through a Base class pointer when `~Base()` is NOT declared `virtual`?',
            options: [
              'Undefined Behavior: only ~Base() runs and ~Derived() is skipped, leaking any resources held by Derived.',
              'The compiler automatically makes ~Base() virtual.',
              'Both destructors run normally.',
              'Nothing; destructors are never needed in inheritance.'
            ],
            correctIndex: 0,
            explanation: 'Non-virtual destructors use static binding on the pointer type (Base*), bypassing the derived destructor.'
          },
          {
            question: 'Where does the C++ compiler store the hidden `vptr` and the `vtable`?',
            options: [
              'Each polymorphic object instance holds a `vptr` pointer; one shared `vtable` per class lives in static read-only memory (.rodata/Flash).',
              'Every object instance carries a full copy of every function body.',
              'Both live on the CPU stack.',
              'They are generated only at runtime in JavaScript.'
            ],
            correctIndex: 0,
            explanation: 'Sharing a single vtable per class in read-only memory keeps per-object overhead down to a single pointer.'
          },
          {
            question: 'Why should you always annotate overridden methods in derived classes with the `override` keyword?',
            options: [
              'If the method signature or `const`-ness mismatches the base virtual method, the compiler emits a compile error instead of silently creating a new unrelated method.',
              'It makes virtual calls 100x faster.',
              'It deletes the base class implementation.',
              'It disables dynamic dispatch.'
            ],
            correctIndex: 0,
            explanation: 'override catches subtle signature mismatches (like missing const or wrong int width) at compile time.'
          }
        ]
      },
      {
        id: 'cpp_oop_stl_t2',
        name: 'STL Containers: vector vs. map vs. unordered_map',
        desc: 'Choosing contiguous cache-friendly vector, O(log N) Red-Black tree map, or O(1) hash unordered_map.',
        theory: `### Picking the Right STL Container for Speed & Cache Locality
1. **\`std::vector<T>\` (Default Choice)**: Contiguous heap array! Sequential iteration is blazingly fast due to **CPU L1/L2 cache prefetching**. Always call \`.reserve(N)\` upfront when approximate count is known to avoid repeated reallocations and iterator invalidation!
2. **\`std::map<K, V>\`**: Balanced **Red-Black Binary Tree** (**O(log N)** lookup, **keys always sorted**). Good when you need range queries (\`lower_bound\`) or pointer stability across inserts.
3. **\`std::unordered_map<K, V>\`**: **Hash Table** (**O(1) average** lookup, unsorted). Faster than \`std::map\` for large key-value lookups when order doesn't matter.`,
        code: `#include <iostream>
#include <vector>
#include <unordered_map>
#include <string>

int main() {
    // 1. vector + reserve() prevents reallocation churn
    std::vector<int> samples;
    samples.reserve(4);
    samples.emplace_back(1024);
    samples.emplace_back(2048);

    // 2. O(1) hash lookup for command codes
    std::unordered_map<std::string, int> regMap = {
        {"CTRL", 0x01}, {"STATUS", 0x04}
    };
    if (auto it = regMap.find("CTRL"); it != regMap.end()) {
        std::cout << "CTRL offset: " << it->second << " | samples[0]=" << samples[0] << "\\n";
    }
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. vector::reserve(4) Pre-Allocates Contiguous Slab',
            description: 'Allocates 16 bytes once upfront; capacity() = 4, size() = 0 -> zero reallocs during next 4 pushes.',
            highlightCode: 'samples.reserve(4);',
            stateSummary: 'Capacity: 4 | Size: 0 | Reallocations Needed: 0'
          },
          {
            title: '2. emplace_back Constructs In-Place',
            description: 'Constructs elements directly inside vector buffer without temporary copies.',
            highlightCode: 'samples.emplace_back(1024);',
            stateSummary: 'Size: 2 / 4 | Cache Locality: 100% Contiguous'
          },
          {
            title: '3. O(1) Hash Probe in unordered_map',
            description: 'regMap.find("CTRL") hashes key and probes bucket directly in O(1) average time.',
            highlightCode: 'regMap.find("CTRL")',
            stateSummary: 'Found: 0x01 | Complexity: O(1) Average'
          },
          {
            title: '4. Contrast with O(log N) Ordered std::map',
            description: 'Use std::map only when sorted key iteration or lower_bound() range queries are required.',
            highlightCode: '// std::map = Red-Black Tree O(log N)',
            stateSummary: 'Container Trade-Offs Applied'
          }
        ],
        quiz: [
          {
            question: 'What happens to existing iterators and pointers into a `std::vector` when `push_back()` exceeds `capacity()`?',
            options: [
              'All existing iterators, pointers, and references to elements become INVALIDATED because the vector reallocates to a new memory address.',
              'Iterators automatically update to the new buffer.',
              'Nothing; vectors never move in memory.',
              'The program throws a syntax error.'
            ],
            correctIndex: 0,
            explanation: 'When capacity is exceeded, std::vector allocates a larger contiguous block, moves elements, and frees the old block, invalidating old pointers/iterators.'
          },
          {
            question: 'What is the difference in time complexity and ordering between `std::map` and `std::unordered_map`?',
            options: [
              'std::map is a sorted Red-Black tree with O(log N) lookup; std::unordered_map is an unsorted hash table with O(1) average lookup.',
              'std::map is O(1) and unsorted; std::unordered_map is O(N^2).',
              'Both store elements contiguously like std::vector.',
              'std::unordered_map only accepts integer keys.'
            ],
            correctIndex: 0,
            explanation: 'std::map maintains sorted key order in O(log N), while std::unordered_map trades order for O(1) average hash lookups.'
          },
          {
            question: 'Why should you call `vec.reserve(N)` before pushing N elements into a `std::vector`?',
            options: [
              'It performs a single heap allocation upfront, eliminating repeated geometric reallocations and copies.',
              'It initializes all N elements to 0 like resize().',
              'It sorts the vector.',
              'It locks the vector against modification.'
            ],
            correctIndex: 0,
            explanation: 'reserve(N) increases capacity without changing size(), avoiding intermediate reallocations while pushing.'
          }
        ]
      },
      {
        id: 'cpp_oop_stl_t3',
        name: 'Templates, constexpr & Lambdas with Captures',
        desc: 'Zero-overhead compile-time generics, compile-time constexpr evaluation, and inline lambda capture rules.',
        theory: `### Compile-Time Power & Inline Lambdas in Modern C++
#### 1. Zero-Overhead Templates & \`constexpr\`
* **Templates**: Generate type-specialized machine code at compile time (e.g., \`RingBuffer<uint16_t, 64>\`) with **zero runtime virtual-call overhead**!
* **\`constexpr\`**: Computes lookup tables, CRCs, and math constants **at compile time** so the MCU boots with results already baked into Flash!

#### 2. Lambda Expressions & Capture Hazards
\`[capture](params) { body }\` compiles into an anonymous lightweight functor struct:
* \`[=]\` copies captured locals by value; \`[&]\` captures by reference.
* **Dangling Reference Trap**: **NEVER** return or pass a \`[&]\` lambda to an asynchronous thread/timer that outlives the local scope—its captured references will dangle! Capture explicitly by value (\`[id, count]\`) for async callbacks.`,
        code: `#include <iostream>
#include <array>
#include <algorithm>

// Evaluated 100% at compile time! Zero runtime CPU cycles!
constexpr uint32_t compute_baud_div(uint32_t clkHz, uint32_t baud) {
    return (clkHz + baud / 2U) / baud;
}

template <typename T, size_t N>
void clamp_all(std::array<T, N>& arr, T maxVal) {
    // Inline lambda captures maxVal safely by value [maxVal]
    std::for_each(arr.begin(), arr.end(), [maxVal](T& elem) {
        if (elem > maxVal) elem = maxVal;
    });
}

int main() {
    constexpr uint32_t div = compute_baud_div(80000000U, 115200U);
    std::array<int, 4> pwm = { 20, 120, 85, 150 };
    clamp_all(pwm, 100);
    std::cout << "Compile-time UART div=" << div << " | Clamped[1]=" << pwm[1] << "\\n";
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Evaluate constexpr Function at Compile Time',
            description: 'Compiler computes compute_baud_div(80000000, 115200) = 694 before emitting binary—0 runtime instructions!',
            highlightCode: 'constexpr uint32_t div = compute_baud_div(...);',
            stateSummary: 'Constant Folded: 694 | Runtime Cost: 0 CPU Cycles'
          },
          {
            title: '2. Instantiate Template for <int, 4>',
            description: 'Compiler stamps out clamp_all<int, 4> directly using stack-allocated std::array (zero heap).',
            highlightCode: 'template <typename T, size_t N>',
            stateSummary: 'Heap Allocations: 0 | Stack Array Size: 16 B'
          },
          {
            title: '3. Lambda Functor Inlined by Optimizer',
            description: '[maxVal](int& elem) compiles directly into inline register comparisons inside the loop.',
            highlightCode: '[maxVal](T& elem) { if (elem > maxVal) elem = maxVal; }',
            stateSummary: 'Function Call Overhead: 0 (Inlined)'
          },
          {
            title: '4. Array Clamped In-Place',
            description: '[20, 120, 85, 150] becomes [20, 100, 85, 100] in one pass.',
            highlightCode: 'pwm[1] == 100',
            stateSummary: 'Execution Complete | Zero Heap Usage'
          }
        ],
        quiz: [
          {
            question: 'When a variable is declared `constexpr uint32_t div = compute_baud_div(80000000, 115200);`, when is the division performed?',
            options: [
              'At compile time by the C++ compiler, baking the constant 694 directly into the binary.',
              'On every loop iteration at runtime.',
              'Only inside a separate background thread.',
              'At link time by Python.'
            ],
            correctIndex: 0,
            explanation: 'constexpr guarantees compile-time constant evaluation when initialized with constant expressions, costing zero runtime CPU.'
          },
          {
            question: 'Why is capturing local variables by reference `[&]` dangerous when passing a lambda to a background thread or async timer?',
            options: [
              'The enclosing function may return and destroy those local variables before the background lambda executes, leaving dangling references.',
              'Capture by reference only works for integers.',
              'Lambdas cannot be passed to functions.',
              'It makes the lambda read-only.'
            ],
            correctIndex: 0,
            explanation: 'Async/deferred callbacks outliving the creating stack frame must capture by value (or shared_ptr) to avoid dangling references.'
          },
          {
            question: 'Why are C++ templates often called "zero-cost abstractions" in embedded systems?',
            options: [
              'The compiler generates type-specific machine code at compile time without runtime vtable lookups or heap boxing.',
              'Templates skip linking.',
              'Templates run on the GPU.',
              'Templates reduce binary size to 0 bytes.'
            ],
            correctIndex: 0,
            explanation: 'Template instantiation resolves types statically during compilation, allowing full inlining with zero runtime indirection.'
          }
        ]
      }
    ]
  },
  {
    id: 'cpp_concurrency',
    number: 3,
    name: 'Modern C++ Concurrency & Embedded Idioms',
    summary: 'std::thread & std::jthread, std::unique_lock & condition_variable, and std::atomic lock-free flags.',
    topics: [
      {
        id: 'cpp_concurrency_t1',
        name: 'std::thread, std::scoped_lock & Deadlock-Free Mutexes',
        desc: 'Spawning C++ OS threads safely, preventing join/detach crashes, and locking multiple mutexes without AB-BA deadlock.',
        theory: `### Safe Multi-Threading in Modern C++
#### 1. Never Forget \`.join()\` on \`std::thread\`!
If a \`std::thread\` object leaves scope while still **joinable** (neither \`.join()\` nor \`.detach()\` was called), its destructor calls **\`std::terminate()\`** and crashes your entire program! (C++20 introduced \`std::jthread\`, which automatically joins on destruction!).

#### 2. Locking Multiple Mutexes Safely with \`std::scoped_lock\` (C++17)
Remember the classic AB-BA deadlock when Thread 1 locks \`mA\` then \`mB\`, while Thread 2 locks \`mB\` then \`mA\`?
**\`std::scoped_lock lock(mA, mB);\`** acquires **multiple mutexes simultaneously using a built-in deadlock-avoidance algorithm** and unlocks both deterministically via RAII!`,
        code: `#include <iostream>
#include <thread>
#include <mutex>

std::mutex g_mA, g_mB;
int g_sharedTotal = 0;

void worker(int delta) {
    // C++17 scoped_lock locks BOTH mutexes deadlock-free via RAII!
    std::scoped_lock lock(g_mA, g_mB);
    g_sharedTotal += delta;
}

int main() {
    std::thread t1(worker, 10);
    std::thread t2(worker, 25);

    // Must join before leaving scope (or use C++20 std::jthread)
    t1.join();
    t2.join();
    std::cout << "Thread-safe Total: " << g_sharedTotal << "\\n";
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Spawn Two Concurrent OS Threads',
            description: 't1 and t2 begin executing worker() concurrently across OS cores.',
            highlightCode: 'std::thread t1(worker, 10); std::thread t2(worker, 25);',
            stateSummary: 'Active Threads: 3 (main + t1 + t2)'
          },
          {
            title: '2. std::scoped_lock Uses Deadlock-Free Multi-Lock',
            description: 'Even if multiple threads lock g_mA & g_mB, scoped_lock avoids circular AB-BA stalls.',
            highlightCode: 'std::scoped_lock lock(g_mA, g_mB);',
            stateSummary: 'Both Mutexes Locked Atomically | Race Condition: Prevented'
          },
          {
            title: '3. RAII Unlocks Both Mutexes Automatically',
            description: 'Leaving worker() destructs lock and releases g_mB and g_mA so t2 enters immediately.',
            highlightCode: '// ~scoped_lock() unlocks g_mA, g_mB',
            stateSummary: 'g_sharedTotal: 10 -> 35 | Zero Data Races'
          },
          {
            title: '4. join() Synchronizes Before Reading Result',
            description: 'main() blocks cleanly on t1.join() and t2.join(), avoiding std::terminate() on scope exit.',
            highlightCode: 't1.join(); t2.join();',
            stateSummary: 'Threads Joined Cleanly | Output: 35'
          }
        ],
        quiz: [
          {
            question: 'What happens in C++ if a `std::thread` object goes out of scope and is destroyed without calling `.join()` or `.detach()`?',
            options: [
              'The destructor invokes std::terminate(), immediately aborting the entire program.',
              'The thread silently continues running safely.',
              'The thread is automatically joined (prior to C++20 std::jthread).',
              'The compiler refuses to compile.'
            ],
            correctIndex: 0,
            explanation: 'std::thread requires explicit join() or detach() before destruction; C++20 std::jthread fixes this by auto-joining.'
          },
          {
            question: 'How does C++17 `std::scoped_lock lock(m1, m2)` improve upon locking two separate `std::lock_guard`s one after another?',
            options: [
              'scoped_lock locks all provided mutexes using a deadlock-avoidance algorithm, preventing AB-BA circular deadlocks.',
              'scoped_lock ignores mutexes in Release builds.',
              'scoped_lock copies the mutexes.',
              'scoped_lock works only with a single mutex.'
            ],
            correctIndex: 0,
            explanation: 'Variadic std::scoped_lock uses std::lock() internally to acquire multiple locks safely without order-inversion deadlocks.'
          },
          {
            question: 'Which C++20 thread class automatically calls join() in its destructor and supports cooperative cancellation?',
            options: [
              'std::jthread',
              'std::uthread',
              'std::pthread',
              'std::vthread'
            ],
            correctIndex: 0,
            explanation: 'std::jthread ("joining thread") brings RAII joining and std::stop_token cancellation support.'
          }
        ]
      },
      {
        id: 'cpp_concurrency_t2',
        name: 'Condition Variables & Producer-Consumer Queues',
        desc: 'Replacing CPU-burning spin loops with std::condition_variable wait predicates and spurious wakeup protection.',
        theory: `### Event-Driven Thread Wakeups with \`std::condition_variable\`
Polling a shared queue inside a \`while (q.empty()) {}\` loop wastes 100% CPU. **\`std::condition_variable\`** puts consumer threads to sleep inside the OS kernel until a producer pushes work and calls \`.notify_one()\`.

#### Why You MUST Always Pass a Predicate Lambda to \`.wait()\`
OS thread schedulers can occasionally wake a sleeping thread **spuriously** (even when no producer called notify)! Calling:
\`\`\`cpp
cv.wait(lock, [&]{ return !queue.empty(); }); // SAFE! Re-checks condition automatically!
\`\`\`
atomically unlocks \`lock\`, sleeps, re-locks on wakeup, and **automatically loops back to sleep if \`queue.empty()\` is still true**! Note: \`condition_variable\` requires \`std::unique_lock<std::mutex>\` (not \`lock_guard\`) because \`wait()\` temporarily unlocks the mutex while sleeping.`,
        code: `#include <iostream>
#include <queue>
#include <mutex>
#include <condition_variable>
#include <thread>

std::mutex mtx;
std::condition_variable cv;
std::queue<int> jobs;
bool done = false;

void consumer() {
    while (true) {
        std::unique_lock<std::mutex> lock(mtx);
        // Predicate protects against spurious wakeups & missed notifications!
        cv.wait(lock, [] { return !jobs.empty() || done; });
        if (jobs.empty() && done) break;

        int job = jobs.front(); jobs.pop();
        lock.unlock(); // Unlock BEFORE slow job processing!
        std::cout << "Processed job: " << job << "\\n";
    }
}

int main() {
    std::thread c(consumer);
    { std::lock_guard lk(mtx); jobs.push(42); done = true; }
    cv.notify_one();
    c.join();
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Consumer Acquires unique_lock & Checks Predicate',
            description: 'jobs is empty and done == false; cv.wait() atomically unlocks mtx and suspends consumer in OS kernel.',
            highlightCode: 'cv.wait(lock, [] { return !jobs.empty() || done; });',
            stateSummary: 'Consumer: SLEEPING (0% CPU) | Mutex: UNLOCKED'
          },
          {
            title: '2. Producer Pushes Job & Calls notify_one()',
            description: 'Producer locks mtx, pushes 42, sets done=true, unlocks, and signals cv.notify_one().',
            highlightCode: 'jobs.push(42); cv.notify_one();',
            stateSummary: 'Queue Depth: 1 | Consumer Waking'
          },
          {
            title: '3. Consumer Re-Acquires Mutex & Verifies Predicate',
            description: 'cv.wait() re-locks mtx before returning; predicate sees !jobs.empty() == true (spurious-wakeup safe!).',
            highlightCode: 'int job = jobs.front(); jobs.pop();',
            stateSummary: 'Consumer: RUNNING | Job Extracted: 42'
          },
          {
            title: '4. Early Manual Unlock Before Heavy Work',
            description: 'lock.unlock() frees mtx while consumer prints/processes job so producers are never blocked.',
            highlightCode: 'lock.unlock();',
            stateSummary: 'Concurrency Maximized | Clean Exit'
          }
        ],
        quiz: [
          {
            question: 'Why does `std::condition_variable::wait()` require `std::unique_lock<std::mutex>` rather than `std::lock_guard<std::mutex>`?',
            options: [
              'wait() must temporarily unlock the mutex while the thread sleeps and re-lock it upon waking, which lock_guard does not permit.',
              'lock_guard is only for integers.',
              'unique_lock runs without a mutex.',
              'condition_variable deletes the lock.'
            ],
            correctIndex: 0,
            explanation: 'unique_lock provides manual lock()/unlock() semantics needed internally by condition_variable::wait().'
          },
          {
            question: 'Why should you always pass a predicate lambda `cv.wait(lock, []{ return ready; })` instead of calling `cv.wait(lock)` bare?',
            options: [
              'The predicate guards against OS spurious wakeups and missed notifications if ready became true before wait() began.',
              'It makes the thread run 10x faster.',
              'Bare wait() does not compile in C++11.',
              'Predicates automatically unlock all other threads.'
            ],
            correctIndex: 0,
            explanation: 'Wait with a predicate loops cleanly until the condition actually holds, surviving spurious wakeups safely.'
          },
          {
            question: 'Why is calling `lock.unlock()` before processing the popped job good practice in a consumer loop?',
            options: [
              'It allows producers to push new items into the queue concurrently while the consumer processes the popped job.',
              'It deletes the job from memory.',
              'It prevents exceptions.',
              'It turns unique_lock into shared_ptr.'
            ],
            correctIndex: 0,
            explanation: 'Holding the mutex only during quick queue pop minimizes lock contention.'
          }
        ]
      },
      {
        id: 'cpp_concurrency_t3',
        name: 'Lock-Free Flags & Counters with std::atomic',
        desc: 'Why volatile is broken for C++ threads and how std::atomic<T> guarantees race-free increments and memory ordering.',
        theory: `### Why \`volatile\` Does NOT Make C++ Thread-Safe (Use \`std::atomic\`)
A common bug from C/Java programmers coming to C++ is writing \`volatile bool stopFlag = false;\` or \`volatile int counter = 0;\` to communicate between threads.
* In C++, **\`volatile\` is strictly for hardware memory-mapped registers**, NOT multi-threading!
* \`counter++\` on a \`volatile int\` is STILL a non-atomic Read-Modify-Write race condition, AND the CPU/compiler can reorder surrounding non-volatile writes across it!

#### The Right Tool: \`std::atomic<T>\`
\`std::atomic<bool>\` and \`std::atomic<int>\` generate **hardware atomic instructions** (like x86 \`LOCK XADD\` or ARM \`LDREX/STREX\`) plus **memory-order barriers** (\`memory_order_seq_cst\` by default, or \`acquire/release\`)—guaranteeing **zero data races** without OS mutex syscalls!`,
        code: `#include <iostream>
#include <atomic>
#include <thread>

std::atomic<bool> g_stopRequested{false};
std::atomic<uint32_t> g_packetCount{0};

void rx_worker() {
    while (!g_stopRequested.load(std::memory_order_acquire)) {
        // Atomic hardware increment (no mutex needed!)
        g_packetCount.fetch_add(1, std::memory_order_relaxed);
        if (g_packetCount.load() >= 1000) break;
    }
}

int main() {
    std::thread t1(rx_worker);
    std::thread t2(rx_worker);
    t1.join(); t2.join();
    std::cout << "Exact Atomic Packet Count: " << g_packetCount.load() << "\\n";
    return 0;
}`,
        simulationSpec: [
          {
            title: '1. Initialize Lock-Free Atomic Counters',
            description: 'g_packetCount.is_lock_free() == true on 32/64-bit CPUs (no hidden mutex!).',
            highlightCode: 'std::atomic<uint32_t> g_packetCount{0};',
            stateSummary: 'Lock-Free: YES | Hardware Atomic Ready'
          },
          {
            title: '2. Concurrent fetch_add(1) Across Two Cores',
            description: 'Both threads execute atomic hardware RMW (LOCK XADD / LDREX-STREX) so zero increments are ever lost.',
            highlightCode: 'g_packetCount.fetch_add(1, std::memory_order_relaxed);',
            stateSummary: 'Lost Updates: 0 | OS Mutex Syscalls: 0'
          },
          {
            title: '3. Acquire-Release Memory Barrier Synchronization',
            description: 'store(release) paired with load(acquire) prevents CPU/compiler reordering across the flag handoff.',
            highlightCode: 'g_stopRequested.load(std::memory_order_acquire)',
            stateSummary: 'Memory Visibility Guaranteed Across Cores'
          },
          {
            title: '4. Exact Deterministic Tally',
            description: 'Unlike plain int++ or volatile int++, atomic counter preserves every increment cleanly.',
            highlightCode: 'g_packetCount.load()',
            stateSummary: 'Data Races: 0 (ThreadSanitizer Clean)'
          }
        ],
        quiz: [
          {
            question: 'Why is `volatile int count = 0; count++;` NOT thread-safe across two C++ threads?',
            options: [
              'volatile does not make Read-Modify-Write (`count++`) atomic across cores and does not establish inter-thread happens-before memory ordering; use `std::atomic<int>` instead.',
              'volatile freezes the CPU.',
              'C++ does not allow incrementing volatile variables.',
              'volatile makes variables local to each thread.'
            ],
            correctIndex: 0,
            explanation: 'C++ volatile prevents optimizing away memory-mapped I/O, not multi-core data races; std::atomic provides both atomicity and memory fences.'
          },
          {
            question: 'What hardware benefit does `std::atomic<uint32_t>::fetch_add(1)` typically have over locking a `std::mutex`?',
            options: [
              'It uses a single lock-free CPU atomic instruction (LDREX/STREX or LOCK XADD) with no kernel sleep or mutex contention.',
              'It disables interrupts on the entire motherboard.',
              'It allocates 1 KB per increment.',
              'It runs on a separate GPU.'
            ],
            correctIndex: 0,
            explanation: 'Lock-free atomic primitives execute directly in CPU hardware cache coherency protocols without OS mutex overhead.'
          },
          {
            question: 'Which default memory ordering does `atomicVar = true;` or `atomicVar.load()` use if no `std::memory_order` argument is specified?',
            options: [
              'std::memory_order_seq_cst (sequentially consistent, the strongest and safest ordering).',
              'std::memory_order_relaxed.',
              'No ordering at all.',
              'Random ordering.'
            ],
            correctIndex: 0,
            explanation: 'C++ defaults all atomic operations to sequential consistency so code behaves intuitively without subtle reordering surprises.'
          }
        ]
      }
    ]
  }
];
