# JobMatch AI documentation

JobMatch AI is a local-first, deterministic internship decision-support tool. This documentation is based on the current repository source and project files.

## Guides
| Reader goal | Document |
|---|---|
| Understand goals, scope and requirements | [Project overview](project-overview.md) |
| Install and run locally | [Getting started](getting-started.md) |
| Use the workspace | [User guide](user-guide.md) |
| Understand architecture and module boundaries | [Architecture](architecture.md) |
| Interpret eligibility, evidence and scoring | [Decision model](decision-model.md) |
| Integrate with the API | [API reference](api-reference.md) |
| Run tests and review security boundaries | [Testing and security](testing-security.md) |
| Contribute and navigate the source | [Development guide](development.md) |
| Understand visual design | [Design research](design-research.md) |
| Research notes | [Dark/offline/persistence research](research-dark-offline.md) |
| Documentation methodology | [References](references.md) |

## Product boundary
The matching engine is deterministic and does not use an external LLM. It does not predict selection probability, verify employers, or submit applications. Parsing and risk detection are heuristic, so users must verify extracted data against source documents.

The source code and Pydantic models are authoritative when documentation and implementation differ.
