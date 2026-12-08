# C++ Code Review & Optimization Guidelines

## Syntax and Logical Error Prevention
- Prefer RAII and smart pointers (`std::unique_ptr`, `std::shared_ptr`) or stack containers (`std::vector`, `std::string`) over raw `new`/`delete` to prevent memory leaks.
- Follow the Rule of Three / Five / Zero when a class manages raw resources.
- Avoid returning references or pointers to local stack variables (dangling references).
- Initialize all member variables in constructor initializer lists in declaration order.
- Beware iterator invalidation when inserting into or erasing from `std::vector` or `std::unordered_map` during iteration.

## Security Vulnerability Best Practices
- Avoid C-style unbounded string/memory functions (`strcpy`, `sprintf`, `gets`); use `std::string`, `std::string_view`, and bounds-checked `.at()` when indices are untrusted.
- Guard against signed/unsigned integer overflow and narrowing conversions (`static_cast`).
- Never pass untrusted input as a format string to `printf` or `snprintf`.
- Check pointer/optional validity (`if (ptr != nullptr)`) before dereferencing raw pointers or `std::optional`.

## Time and Space Complexity Optimization
- Pass large objects (`std::string`, `std::vector`, structs) by `const T&` (or `std::string_view`) instead of by value to avoid O(n) deep copies.
- Use `vector.reserve(n)` when the target size is known, and prefer `emplace_back` / move semantics (`std::move`) to minimize allocations.
- Replace O(n^2) nested loops with `std::unordered_map` / `std::unordered_set` (O(1) average lookup) or `std::sort` + binary search (`O(n log n)`).
- Avoid `std::endl` inside tight loops because it forces a stream flush every line; use `'\n'` instead.

## Duplicate Code and Maintainability
- Use templates, lambdas, or helper functions to eliminate duplicated logic across similar overloads or branches.
- Prefer `nullptr` over `NULL`, `enum class` over unscoped enums, and `const`/`constexpr` wherever values should not mutate.
