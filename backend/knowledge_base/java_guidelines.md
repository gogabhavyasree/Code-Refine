# Java Code Review & Optimization Guidelines

## Syntax and Logical Error Prevention
- Compare `String` and object values using `.equals()` or `Objects.equals(a, b)` rather than `==` (which compares object references).
- Guard against `NullPointerException` by validating parameters early or using `Optional` cleanly.
- Ensure `try-with-resources` (`try (BufferedReader br = ...)`) is used for streams, JDBC connections, and readers so resources are always closed.
- Override both `equals()` and `hashCode()` together when objects are stored in `HashMap` or `HashSet`.
- Avoid modifying a collection while iterating over it with a `for-each` loop (which throws `ConcurrentModificationException`); use `Iterator.remove()` or `removeIf()`.

## Security Vulnerability Best Practices
- Always use `PreparedStatement` with bound parameters instead of concatenating user input into SQL strings in `Statement.executeQuery()`.
- Avoid Java native deserialization (`ObjectInputStream.readObject()`) on untrusted payloads; prefer safe JSON serialization with strict schemas.
- Do not hardcode database passwords, JWT secrets, or API keys in `.java` source files.
- Use `SecureRandom` instead of `java.util.Random` for security tokens, session IDs, or cryptographic salts.
- Validate paths against a canonical base directory (`Path.normalize()`) to prevent directory traversal.

## Time and Space Complexity Optimization
- Use `StringBuilder` instead of `+` string concatenation inside loops to avoid O(n^2) string copying.
- Use `HashMap` or `HashSet` (O(1) average lookup) instead of scanning `ArrayList` with `.contains()` inside loops (O(n^2)).
- Pre-size `ArrayList` or `HashMap` when the approximate capacity is known to reduce resizing overhead.
- Prefer primitive streams or standard loops over heavy boxed `Stream<Integer>` pipelines in tight performance-critical loops.

## Duplicate Code and Maintainability
- Extract repeated validation, mapping, or exception-handling blocks into private helper methods or utility classes.
- Keep methods small and cohesive, favor interfaces (`List`, `Map`) over concrete implementations in method signatures, and handle checked exceptions meaningfully rather than swallowing them.
