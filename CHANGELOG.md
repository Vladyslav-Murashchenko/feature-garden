# Changelog

## 1.0.0 — first versioned architecture

### Architecture

- Removed `shared-features/` entirely from Feature Garden.
- Reuse cohesive business functionality through focused libraries in `libs/`. A business library may depend on other libraries through explicitly declared, acyclic dependencies.
- In the rare case where an entire feature with an internal tree must be reused, move it to the root of `features/` and compose it with its consumers in the app layer.

### Migrating existing shared features

- Move a relatively small shared feature into a focused library and update its consumers to import the library modules.
- For a large shared feature with recursive nested features, move its subtree to a root feature under `features/`. Define the consumer-facing contract in a library. The app layer connects the feature to its consumers through props or dependency injection using a contract or provider defined in that library.
- Update imports and ESLint boundaries to remove the shared-features.

The previous architecture was unversioned. The `productivity-up` reference application has not yet been migrated to 1.0.0.
