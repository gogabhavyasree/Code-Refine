# C Code Review & Optimization Guidelines

## Syntax and Logical Error Prevention
- Always check the return value of `malloc()`, `calloc()`, and `realloc()` for `NULL` before dereferencing.
- Free dynamically allocated memory once along every exit path and set pointers to `NULL` after `free()` to avoid double-free and dangling pointer bugs.
- Initialize all local variables and arrays before reading them to prevent undefined behavior.
- Verify array bounds (`0 <= i < size`) on every index access and ensure `'\0'` null termination for C strings.
- Check signed/unsigned comparisons and integer overflow before computing buffer sizes (`size_t`).

## Security Vulnerability Best Practices
- Never use `gets()`, `strcpy()`, `strcat()`, or unbounded `sprintf()`; replace them with `fgets()`, `snprintf()`, or bounds-checked `strncpy()` with explicit null termination.
- Never pass user-controlled strings directly as the format argument to `printf(user_input)`; always use `printf("%s", user_input)` to prevent format-string vulnerabilities.
- Validate untrusted sizes before `memcpy()` or `malloc()` to prevent heap buffer overflows and integer wrap-around.
- Clear sensitive buffers (passwords, keys) before freeing when handling secrets.

## Time and Space Complexity Optimization
- Avoid calling `strlen(str)` inside loop conditions (`for (int i = 0; i < strlen(s); i++)`), which turns an O(n) loop into O(n^2); cache the length first.
- Choose appropriate data structures (hash tables, sorted arrays with binary search `O(log n)`, or prefix sums) instead of nested O(n^2) linear scans.
- Minimize unnecessary heap allocations inside tight loops by reusing stack buffers or pre-allocated memory.

## Duplicate Code and Maintainability
- Factor repeated cleanup logic using `goto cleanup;` error-handling patterns or small `static inline` helper functions.
- Use `const` correctness for read-only pointer parameters, define magic numbers with `enum` or `#define` / `const`, and compile cleanly with `-Wall -Wextra`.
