# Feature Garden Engineering Guide

This guide focuses on the practical side of Feature Garden. It helps you make decisions throughout the entire project lifecycle — from initial setup to long-term evolution.

The `productivity-up` project linked in older examples has not yet been updated to architecture version 1.0.1. The library examples below show the intended current structure, not its present file layout.

I recommend reading [Feature Garden Core](./core.md) before this guide.

**Initial setup:**
- [How to start a new project?](#how-to-start-a-new-project)
- [What libraries to start with?](#what-libraries-to-start-with)
- [How to migrate an existing codebase?](#how-to-migrate-an-existing-codebase)

**Daily decisions:**
- [How to split the UI into features?](#how-to-split-the-ui-into-features)
- [How to keep complexity under control as the system grows?](#how-to-keep-complexity-under-control-as-the-system-grows)
- [When and how to create a nested feature?](#when-and-how-to-create-a-nested-feature)
- [Where should this module live?](#where-should-this-module-live)
- [What belongs in the app layer?](#what-belongs-in-the-app-layer)
- [How to reuse code?](#how-to-reuse-code)
- [Examples of focused libraries](#examples-of-focused-libraries)
- [When to promote code to a root feature?](#when-to-promote-code-to-a-root-feature)
- [How to compose independent features?](#how-to-compose-independent-features)
- [How to hide library internals?](#how-to-hide-library-internals)
- [How to manage state?](#how-to-manage-state)
- [How to test the codebase?](#how-to-test-the-codebase)
- [How to combine Feature Garden with other architectural approaches?](#how-to-combine-feature-garden-with-other-architectural-approaches)

**Long-term evolution:**
- [How to scale development teams?](#how-to-scale-development-teams)
- [How to use with microfrontends?](#how-to-use-with-microfrontends)

**Read next:**
- [AI Assisted Coding Guide](./ai-assisted-coding-guide.md)

## How to start a new project?

To start a new project, follow these steps:

1. Scaffold the project using a framework of your choice.

2. Download Feature Garden skills:
```
npx skills add Vladyslav-Murashchenko/feature-garden --skill feature-garden
```

3. Decide which libraries you want to include from the start.
   See: [What libraries to start with?](#what-libraries-to-start-with)

4. Prompt agent (or follow [skill instructions](../skills/feature-garden/references/project-setup.md) manually):
```
Set up Feature Garden for this project
```
5. Review the generated code.
   Customize `feature-garden.config.yaml` if needed, and fix anything the agent missed or generated incorrectly.

## What libraries to start with?

There is no universal answer to this question — it depends on your application.

However, in most cases, three libraries are a good starting point: `domain`, `api`, and `ui`.

### Domain Library

The goal of the domain library is to extract shared domain models and domain logic from features, centralize them, and make them reusable across the application.

The main property of the domain is that it is completely unaware of any infrastructure.
The domain should not depend on APIs, databases, or external services.

You can think of the domain as the part of the application that would survive a migration to another platform and framework.

Read how to achieve this in "[How to combine Feature Garden with other architectural approaches?](#how-to-combine-feature-garden-with-other-architectural-approaches)" section.

Example from [productivity-up](https://github.com/Vladyslav-Murashchenko/productivity-up):
```
libs/domain/
    ├── model.ts
    └── time-intervals/
        ├── activeTaskInterval.ts
        ├── activeTaskInterval.test.ts
        ├── initialInterval.ts
        ├── initialInterval.test.ts
        ├── timeIntervals.ts
        ├── timeIntervals.test.ts
        ├── validateInterval.ts
        └── validateInterval.test.ts
```

### API Library

The API library centralizes data access logic to avoid duplication across the application.
It exposes abstractions for reading and mutating data, shaped by the framework, data fetching and caching strategies, and the desired level of encapsulation.

For example, an abstraction can encapsulate details about:

- Whether data comes from cache or requires a server request
- How cache invalidation is implemented
- Whether Axios or the native Fetch API is used
- Whether the API uses REST, GraphQL, or tRPC

I recommend using [TanStack Query](https://tanstack.com/query/latest) or a similar solution that handles data fetching, mutations, caching, and request states.
This removes the need for most manual state management, meaning you may not need a dedicated state management library in your initial setup.

### UI Library
The goal of the UI library is to provide a reusable abstraction for the application's appearance.
UI library components should be generic enough to be reused in another application with a completely different domain.

The idea is that when a feature uses the `Button` component, it should not care about:

- Whether it is built from scratch or uses an external UI library
- How theming is implemented
- Unnecessary accessibility details
- Animation and interaction details
- How consistency with the design system is maintained

Abstractions inside the UI library must not know anything about your domain. For example, having `TaskModal` inside the UI library would be wrong, because the UI library shouldn't know that the app is about tasks.

You may choose not to have an internal UI library at all and use an external one. However, there are strong reasons to introduce an internal UI library:

- External UI libraries do not eliminate repetition — common UI patterns still emerge. An internal UI library provides a place to reuse them
- The external libraries API is usually too generic, so in the internal library, you can make it simpler
- At some point, you may decide to switch to a different external UI library. Having an internal abstraction significantly reduces the migration cost

Example from [productivity-up](https://github.com/Vladyslav-Murashchenko/productivity-up):
```
libs/ui/
├── modal/
│   ├── ConfirmModal.tsx         # Confirmation dialog with cancel/confirm actions
│   ├── FormModal.tsx            # Modal with form submit functionality
│   └── Modal.tsx
├── utils/
│   ├── cn.ts                    # ClassName utility
│   ├── formatDuration.ts        # Format milliseconds to "Xh Ym Zs" string
│   └── showToast.ts             # Display toast notifications
├── Button.tsx
├── ButtonGroup.tsx
├── Card.tsx
├── DateTimePicker.tsx
├── FieldError.tsx
├── Input.tsx
├── Label.tsx
├── Spinner.tsx
├── TextField.tsx
└── Toast.tsx
```

## How to migrate an existing codebase?

If you want to adopt Feature Garden in an existing project, avoid rewriting features upfront.

Instead, start by building new features using Feature Garden and gradually pull existing code into it.
To initialize Feature Garden, follow [these steps](#how-to-start-a-new-project) from step 2.

Note that Feature Garden features and libraries must not import anything from the legacy codebase.
At the same time, legacy code is allowed to import from Feature Garden. You can treat all legacy code as part of the app layer.

This constraint naturally forces reusable logic to move into Feature Garden libraries, enabling new features to be built on top of it.

When a legacy feature requires a major update, consider migrating it to the new `features` folder rather than continuing to extend it within the legacy structure.

For a large feature, create a dedicated folder inside `features`, but migrate it incrementally. Start with one module. Identify its dependencies and move the required dependencies first. Then decide [where this module should live](#where-should-this-module-live) and move it to the appropriate place.

During the initial migration, it is acceptable for the feature to expose a wider public API so migrated modules can still be used by legacy code.

Over time, as more code is moved into Feature Garden, the feature can be reorganized into nested features, and its public API should become smaller.

## How to split the UI into features?

Imagine a design like this:

```
Screen 1: Dashboard
┌──────────────────────────────────────────────────────────────┐
│ Header                                                       │
├───────────────┬──────────────────────────────────────────────┤
│ Sidebar       │ Main content                                 │
│               │                                              │
│ - Dashboard   │ ┌──────────────────────────────────────────┐ │
│ - Reports     │ │ Dashboard Summary                        │ │
│               │ │                                          │ │
│               │ │ Total users: 1,240                       │ │
│               │ │ Active projects: 18                      │ │
│               │ │ Pending tasks: 7                         │ │
│               │ └──────────────────────────────────────────┘ │
│               │                                              │
└───────────────┴──────────────────────────────────────────────┘
Screen 2: Reports
┌──────────────────────────────────────────────────────────────┐
│ Header                                                       │
├───────────────┬──────────────────────────────────────────────┤
│ Sidebar       │ Main content                                 │
│               │                                              │
│ - Dashboard   │ ┌──────────────────────────────────────────┐ │
│ - Reports     │ │ Monthly Report                           │ │
│               │ │                                          │ │
│               │ │ Revenue: $24,500                         │ │
│               │ │ Conversion rate: 8.4%                    │ │
│               │ │ New customers: 312                       │ │
│               │ └──────────────────────────────────────────┘ │
│               │                                              │
└───────────────┴──────────────────────────────────────────────┘
```

In this case, the root-level features are:

- AppHeader - shared header
- AppSidebar - shared sidebar
- Dashboard - the Dashboard screen main content
- Reports - the Reports screen main content

The App layer composes these independent features into final screens.

Large features are not a problem — they can be decomposed into nested features on demand, keeping the top-level structure stable.

## How to keep complexity under control as the system grows?

There are different types of complexity in applications. Feature Garden is primarily a tool for managing structural complexity.

In a Feature Garden architecture, structural complexity grows along several dimensions:

- The number of root-level features
- The number of modules within a feature
- The number of modules within libraries
- The number and direction of dependencies between modules

### The number of root-level features
In Feature Garden, root-level features cannot import one another, so adding a new root-level feature usually doesn't affect other features.
This type of complexity is handled naturally by the feature-based approach.

### The number of modules within a feature

Feature Garden provides two options for managing the number of modules inside a feature.

The first option is to move a module into a library. This is useful when the module should be reusable or has a clear responsibility that already belongs to one of the libraries. For example, domain logic can be moved to the domain library to simplify the feature.

The second option is to decompose the feature into nested features. Nested features are independent of each other. Everything inside a nested feature is private by default, and the parent feature can access only its public entry point.

Read more about when and how to create a nested feature [in the next section](#when-and-how-to-create-a-nested-feature).

### The number of modules within libraries
To prevent libraries from becoming messy and hard to navigate, split them into vertical slices.

Each slice should represent a clear concern. A common heuristic is to align slices with domain entities, use cases, product areas, or stable business ownership boundaries.

Note that slices do not need to be consistent across different libraries — each library should use a slicing strategy that best fits its purpose.

### The number and direction of dependencies between modules
Strictly defined dependency directions constrain the number of possible dependencies.
In Feature Garden, dependencies always flow in a single direction.

**Figure 2. Dependency directions between layers:**
```mermaid
graph LR
    libs["libs"]
    features["features"]
    app["app"]

    features --> libs
    app --> features
```

**Figure 3. Dependency directions between core libraries:**
```mermaid
graph LR
    libs-ui["libs/ui"]
    libs-api["libs/api"]
    libs-domain["libs/domain"]

    libs-api --> libs-domain
```

**Figure 4. Example dependency directions within features:**
```mermaid
graph LR
    feature["feature"]
    nested-1["nested-1"]
    nested-2["nested-2"]
    nested-3["nested-3"]

    feature --> nested-1
    feature --> nested-2
    nested-1 --> nested-3
```

By constraining the direction of dependencies, Feature Garden limits the growth of structural complexity.
For this to work, import directions must be enforced. See the [ESLint enforcement guide](../skills/feature-garden/references/enforcement-eslint.md). Cross-feature composition through dependency injection is reviewed separately.

## When and how to create a nested feature?

To keep features easy to decompose, keep all modules within a feature directly in the feature folder, without additional segmentation.

I do not recommend mixing new functionality with nested feature extraction. Commit your new functionality first.

Then look at the number of modules inside the feature folder. If it becomes hard to predict module dependencies, consider creating a nested feature.

This usually happens when a feature has more than 5 modules. Choose the number that works best for your team and configure `nestedFeatureThreshold` inside `feature-garden.config.yaml`.

When counting modules, treat all technical files that belong to the same module as one module. For example, treat all the files below as one module:
```
Tasks.tsx
Tasks.test.tsx
Tasks.module.css
```

Try to find a group of modules that can be hidden inside a folder and exposed through a small public API. Ideally, a nested feature should expose only one module.

A nested feature should include at least 2 modules. Avoid extracting too many modules as well. Try to extract modules so that the parent feature has 2–`{nestedFeatureThreshold}` modules.

However, clear intent is more important than the exact number of extracted modules. A good heuristic for naming is this: if the nested feature can have an obvious, concise, and clear name, it probably has a clear responsibility.

Example from [productivity-up](https://github.com/Vladyslav-Murashchenko/productivity-up):
```
features/
└── tasks/               # This app has only one root feature, this is fine
    ├── index.ts         # exports Tasks
    ├── Filters.tsx
    ├── TaskList.tsx     # imports Task
    ├── Tasks.tsx        # imports CreateTask, ActiveTask
    ├── Tasks.test.tsx
    ├── useTemporaryHiddenTaskId.ts
    ├── active-task/
    │   ├── index.ts     # exports ActiveTask
    │   ├── ActiveTask.tsx
    │   ├── ActiveTask.test.tsx
    │   ├── TaskName.tsx
    │   └── Timer.tsx
    ├── create-task/
    │   ├── index.ts     # exports CreateTask
    │   ├── CreateTask.tsx
    │   ├── CreateTask.test.tsx
    │   └── useAutoFocusOnDesktop.ts
    └── task/
        ├── index.ts     # exports Task
        ├── DeleteTask.tsx
        ├── Task.tsx
        ├── Task.test.tsx
        ├── TaskDuration.tsx           # imports TimeIntervalsModal
        ├── TaskName.tsx
        └── time-intervals/
            ├── index.ts               # exports TimeIntervalsModal
            ├── AddIntervalButton.tsx  # imports CreateInterval
            ├── TimeInterval.tsx       # imports EditInterval
            ├── TimeIntervals.tsx
            ├── TimeIntervalsModal.tsx
            ├── TimeIntervalsModal.test.tsx
            ├── sortIntervals.ts
            ├── sortIntervals.test.ts
            └── interval-forms/
                ├── index.ts           # exports CreateInterval, EditInterval
                ├── CreateInterval.tsx       # imports IntervalForm
                ├── CreateInterval.test.tsx
                ├── EditInterval.tsx         # imports IntervalForm
                ├── EditInterval.test.tsx
                └── interval-form/
                    ├── index.ts             # exports IntervalForm
                    ├── IntervalForm.tsx
                    ├── IntervalForm.test.tsx
                    ├── validateInterval.ts
                    └── validateInterval.test.ts
```

In the example above, both `interval-forms` and `interval-form` contain only 2 modules. This suggests that `interval-form` may not be necessary yet. Avoid creating nested features too early. As the feature grows, a better extraction point may be discovered.

## Where should this module live?

A module can often reasonably live in several different places. The choice is acceptable as long as the architectural boundaries are preserved.

If you are unsure, use the decision tree below to decide where the module should live.

**Figure 1. Module placement decision flow**
```mermaid
graph TD
    A{Does it represent a well-defined concern that already has a matching library?}

    A -->|Yes| B[Put it into that library]
    A -->|No| C{Should this module be reusable across features?}

    C -->|No| D[Keep it within the current feature]
    C -->|Yes| E{Are you sure this reuse does not violate SRP?}

    E -->|No| H[Keep local implementations and accept duplication]
    E -->|Yes| G{Does it need recursive decomposition and a narrow public API?}

    G -->|No| F[Create a focused library]
    G -->|Yes, exceptionally| I[Promote to a root feature and compose in app]
```

## What belongs in the app layer?

The app layer is responsible for composing features into pages, and pages into the application, following your framework conventions.

The app layer is also the **composition root** for dependency injection. It selects implementations and supplies them to features through explicit props, callbacks, or providers. This does not require a DI container framework. Keep the wiring close to the relevant route or screen rather than putting it all in one file.

Unlike other layers, the app layer does not have to use a dedicated folder named `app`. Instead, use the folder structure required by your framework.

To compose features into pages, use the nested layout mechanism provided by your framework. If your framework does not have nested layouts, follow the recommended approach for that framework.

You can create as many additional folders as needed. All of them are treated as part of the app layer.

The app layer can also include things such as:

- Routing configuration
- Page layouts
- Application-level provider composition, such as wiring theme, query client, or internationalization providers
- Global error boundaries
- Global loading states
- Global styles
- Metadata configuration
- Application-level redirects
- Framework-specific configuration files

If a contract or reusable module is needed in both features and the app layer, put it in a dedicated library. The app may supply a feature implementation through that contract. Explicitly allow the required app-to-library imports in ESLint.

The app layer should stay thin. It should compose features and configure the application, but it should not contain feature-specific details.

## How to reuse code?

Modules in the same feature folder can share code locally. If different features need the same code, use a focused library when that reuse preserves SRP. A business library may depend on UI, API, and domain libraries when those dependencies are declared in ESLint.

Libraries prioritize direct reuse of individual modules. They can use flat files and vertical slices, but should remain maintainable without a recursive feature tree. A feature can grow through nested features instead. Avoid generic libraries like utils, helpers, components, or hooks, as they tend to accumulate unrelated responsibilities over time.

Library names can describe a broad concern (`ui`, `api`, `domain`) or a focused business capability (`user-picker`, `edit-task-name`). Root feature names describe application capabilities, such as `task-management` or `reporting`.

See the [Libraries vs Features comparison](./core.md#libraries-vs-features) for the structural distinction.

## Examples of focused libraries

Two software engineering principles are not always easy to use together: DRY and SRP.

DRY:
> Every piece of knowledge must have a single, unambiguous, authoritative representation within a system.

SRP:
> A module should have one, and only one, reason to change — that is, one actor.

The problem is that it is hard to distinguish a piece of knowledge from a coincidentally repeated code pattern.
If you accidentally hide a coincidentally repeated code pattern behind a module, that module will likely violate SRP.

In Feature Garden, a good reuse heuristic is to ask whether the module belongs to a dedicated library.

If it does, the module likely represents reusable knowledge and can be extracted into that library. If no existing library fits, a new focused business library may still be appropriate. If the repeated code has different reasons to change in each feature, keep local implementations.

When reuse represents one stable responsibility and does not require a feature tree, place it in a focused library. For example, the task-name editor can be organized as follows:
```
features/
└── tasks/
    ├── ...
    ├── active-task/
    │   ├── ...
    │   └── TaskName.tsx      # imports EditTaskNameModal
    └── task/
        ├── ...
        └── TaskName.tsx      # imports EditTaskNameModal
libs/
└── edit-task-name/
    ├── _EditTaskNameForm.tsx # private to this library
    ├── EditTaskNameModal.tsx
    └── EditTaskNameModal.test.tsx
```
In this proposed structure, `edit-task-name` is a business library with one responsibility: editing a task name. Its public modal can import UI and API libraries if those edges are explicitly allowed in the library dependency DAG. The library does not need a feature tree.
The project's ESLint config must register `lib-edit-task-name` and explicitly allow its required `lib-ui` and `lib-api` dependencies; the reference config only lists the initial libraries.

Note that `active-task` and `task` use different `TaskName` components because the name behaves differently in each place. In `active-task`, the name is truncated. In `task`, the full name is always displayed. If the name takes several lines, the task card itself becomes taller.

This means you stay in control of where to apply DRY and where to intentionally keep duplication.

Another small reusable unit is the time-interval card:
```
features/
└── tasks/
    ├── ...
    ├── active-task/
    │   ├── ...
    │   └── time-intervals/
    │       ├── ...
    │       ├── ActiveTimeInterval.tsx # imports TimeIntervalCard
    │       └── TimeIntervals.tsx      # imports TimeIntervalCard
    └── task/
        ├── ...
        └── time-intervals/
            ├── ...
            └── TimeInterval.tsx       # imports TimeIntervalCard
libs/
└── time-interval/
    └── TimeIntervalCard.tsx
```
Both `task` and `active-task` have local nested features named `time-intervals`.

At the UI, these `time-intervals` features look very similar. However, they have very different behaviors. Inside `task`, `time-intervals` provides full CRUD functionality. Inside `active-task`, `time-intervals` are read-only, and an additional active time interval is displayed.

Extracting both `time-intervals` capabilities into one reusable unit would mix their different behaviors. The focused `time-interval` library shares only the card component.
Register this library and any library-to-library dependencies in ESLint as well.

This way, the card can change in one place. If its behavior diverges across views, each feature can own its own implementation.

When modules in the same feature reuse code, it can remain local to that feature.
Look at the example:
```
features/
└── tasks/
    ├── ...
    └── task/
        ├── ...
        └── time-intervals/
            ├── ...
            └── interval-forms/
                ├── index.ts           # exports CreateInterval, EditInterval
                ├── CreateInterval.tsx       # imports IntervalForm
                ├── CreateInterval.test.tsx
                ├── EditInterval.tsx         # imports IntervalForm
                ├── EditInterval.test.tsx
                └── interval-form/
                    ├── index.ts             # exports IntervalForm
                    ├── IntervalForm.tsx
                    ├── IntervalForm.test.tsx
                    ├── validateInterval.ts
                    └── validateInterval.test.ts
```
In the example, `CreateInterval` and `EditInterval` are modules in `interval-forms`; both use its child feature `interval-form`.

There is no reason to split `CreateInterval` and `EditInterval` into independent features merely to share `IntervalForm`. Both are variants composed inside the same parent.

This is another reason why I recommend postponing nested feature extraction until there are more than `{nestedFeatureThreshold}` modules inside a feature.

## When to promote code to a root feature?

Promotion is an **exceptional** solution, not a routine response to code being used twice. Consider it only when a large, cohesive piece of an existing feature is already recursively decomposed and must be reused independently, or when a business library has grown so much that many private modules need recursive decomposition behind a narrow public API. The need for that tree and encapsulation is the deciding factor; the number of files alone is not.

Move the cohesive unit under `features/` as a root feature. Its consumers must not import it directly. Define a small contract in a suitable library and wire the implementation to consumers in the app layer. If the code is not cohesive enough to share, keep separate local implementations.

The move itself is straightforward because the nested subtree cannot import its parent. Its internal imports can stay the same; the integration work is updating the former parent and wiring independent consumers in the app layer.

## How to compose independent features?

When a root feature needs functionality implemented by another root feature, define the consumer's required contract in a library. The app imports both public feature APIs, chooses the implementation, and injects it through a prop, callback, or provider. A provider or context contract can also live in a library when a deeply nested consumer needs it. The consumer never imports the implementing feature.

For example, `app/tasks-page` can pass the public `TaskEditor` component from `features/task-editor` to the public `Tasks` component from `features/tasks` through a typed `editTask` prop. The contract is defined in `libs/task-editor-contract`. Only the app connects the two features; `features/tasks` depends on the contract, not on `features/task-editor`.

Composition inside a feature tree remains local to a parent and its own children. Do not connect independent child features to one another through props or context inside the feature tree. Review cross-feature wiring in the app layer: static import rules cannot prove where a runtime dependency was injected.

## How to hide library internals?

By default, Feature Garden treats all modules inside a library as public. Since libraries typically contain many unrelated modules, requiring barrel files for libraries would create unnecessary bureaucracy.

However, sometimes you need to hide certain modules behind a library's boundary to achieve the desired encapsulation. For example, a database client or an internal utility should only be used within the library itself.

The [Feature Garden ESLint config](../skills/feature-garden/assets/eslint.config.js) includes a rule that makes modules private to the library. Add a `_` prefix to the module name, and it becomes inaccessible from outside the library:

```
libs/api/
├── tasks.ts          # public — can be imported by features
├── projects.ts       # public — can be imported by features
└── _db.ts            # private — only accessible within libs/api
```

Any import of a `_`-prefixed module from outside the library will trigger an ESLint error.

## How to manage state?

Client-side state can be roughly divided into three categories:

### Server state

Data that comes from the server.

- Managed in `libs/api`
- Includes fetching, caching, synchronization, and optimistic updates
- Typically handled with tools like [TanStack Query](https://tanstack.com/query/latest)

### URL state

State that is reflected in the URL.

- Managed by the router
- Shareable and bookmarkable
- Represents navigation and filtering

### UI state

All other states that are related to the user interface.

- Kept local to components by default
- Passed through explicit props when needed
- Extracted into a library only when local state and props become too cumbersome
- Includes things like modals, selections, and form state

Avoid feature-level global state abstractions. They introduce implicit dependencies between modules within a feature, making future decomposition into nested features harder. If a shared abstraction is needed, extract it into a dedicated `store` library instead.

If state management logic becomes complex and begins to encode domain rules, consider applying [complementary architectural approaches](#how-to-combine-feature-garden-with-other-architectural-approaches).

## How to test the codebase?

In general, I recommend colocating test files with the modules they test.

The domain library should be easy to test with unit tests, especially if it is implemented as a functional core (consisting of pure functions).

For features, use component testing (e.g., with [Testing Library](https://testing-library.com/)) to verify user behavior.
API interactions can be mocked either at the library level or via a mock server (e.g., with [MSW](https://mswjs.io/)).
Mocking the API library is often simpler, but using a mock server provides more realistic coverage by testing the API library as well.

## How to combine Feature Garden with other architectural approaches?

Feature Garden does not try to solve every architectural problem. Instead, it is designed to work well alongside other architectural approaches.

Note that the architectural approaches below are primarily useful for solving complex domain problems. For simpler cases, a composition of features, UI modules, and API modules may be enough. Use simple approaches for simple problems, and introduce the more advanced approaches below only when needed.

### Domain-Driven Design (DDD)

DDD is primarily focused on managing business complexity through explicit domain modeling.

Feature Garden can include a [domain library](#domain-library) for complex domain logic and core models.

Use ubiquitous language when naming modules, features, and library slices.

A bounded context in Feature Garden spans one or more root-level features, domain library slices, and API library slices.

### Clean Architecture

The goal of Clean Architecture is to build systems in which domain logic remains independent of frameworks, UI, API, Web platform, and other implementation details.

The Feature Garden inherits a dependency rule of Clean Architecture — dependencies point inward to the domain. Feature Garden enforces this dependency rule only on the import level. The semantic level remains uncovered.

There are two common ways to cover the dependency rule on the semantic level:

- Object-oriented approach: Ports and Adapters
- Functional approach: Functional Core, Imperative Shell

### Ports and Adapters

Ports and Adapters apply the Dependency Inversion Principle on the architectural level.

In Ports and Adapters, port interfaces usually live inside the inner layers — either the domain or use-cases libraries. This inverts dependencies and keeps the core independent from infrastructure details.

### Functional Core, Imperative Shell

An alternative to Ports and Adapters is to use "Functional Core, Imperative Shell".

In this approach, the domain library is implemented as a set of pure functions. Domain logic is decoupled from IO, state mutation, and other side effects. These effects are handled by the outer features and API, while the domain remains deterministic, testable, and independent from infrastructure details.

My preferred approach is to start with a domain library implemented as a Functional Core. If the application later requires more complex orchestration, a separate use-cases library can be introduced and structured using Ports and Adapters.

## How to scale development teams?

One of the key advantages of Feature Garden is that it scales well from a single developer to multiple teams.

Feature Garden organizes the application into low-coupling features, allowing developers to work on different features in parallel.
Typically, root-level features are owned by a specific developer or team.
It is also common to have a dedicated team responsible for the UI library.

To enable fast integration and avoid blocking each other’s releases, I recommend using Trunk-Based Development together with feature flags.

With this setup, even a single codebase can support a high degree of team autonomy and allow many developers to work effectively in parallel.

As the system grows further, some teams may start to experience additional constraints:

- Coordinating releases across teams becomes more involved
- The cost of a single deployment, including build time and risk, increases
- Stronger isolation between teams becomes desirable

Not every team will run into these challenges, and in many cases, they can still be managed within a single codebase.

Feature Garden does not try to replace higher-level isolation strategies such as monorepos or microfrontends. Instead, it provides a solid foundation for adopting them later if the system needs them.

For example, teams may move to a monorepo with tools like [Nx](https://nx.dev/). In that case, Feature Garden makes package boundaries easier to discover: root-level features already represent natural candidates for extraction into separate packages. Each package can still follow Feature Garden internally with its own feature tree and libraries.

If even stronger isolation is needed, teams can introduce microfrontends on top of the existing architecture without discarding it.

## How to use with microfrontends?

Feature Garden works naturally with microfrontends.

Microfrontends provide deployment and runtime isolation, while Feature Garden controls complexity within each microfrontend.

In an existing microfrontend architecture, the simplest way to get started is to adopt Feature Garden within individual microfrontends.

## Read next

- [AI Assisted Coding Guide](./ai-assisted-coding-guide.md) — use AI as a force multiplier without losing control over structure.


