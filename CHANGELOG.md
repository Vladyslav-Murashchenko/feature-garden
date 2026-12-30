# Changelog

## 1.0.0 — first versioned architecture

This release changes the architecture for reuse between independent features. Focused libraries now cover reusable modules, including cohesive business functionality that combines other libraries through explicit, acyclic dependencies.

Promotion to a root feature is reserved for exceptional cases: reusing a large, already decomposed feature subtree, or decomposing a business library whose many private modules need a recursive tree and a narrow public API. The app layer acts as the composition root and injects such a feature into consumers through an explicit contract.

The previous architecture was unversioned. Projects that adopted it should update their folder structure, import rules, and ESLint configuration when migrating to 1.0.0.
