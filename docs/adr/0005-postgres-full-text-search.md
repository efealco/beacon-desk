# 0005: Knowledge-base retrieval with PostgreSQL full-text search

**Status:** accepted

## Context

AI reply drafts must be grounded in the knowledge base (retrieval-augmented generation). Vector
search needs an embedding model and a vector extension:

- The pgvector extension is not bundled with the PGlite version we use.
- An embedding API would make the demo depend on a second provider and key.

## Decision

Use PostgreSQL full-text search:

- **Column and index.** A generated, weighted `tsvector` column with a GIN index.
- **Query.** `websearch_to_tsquery` for user queries.
- **Ranking and snippets.** `ts_rank` for ranking and `ts_headline` for snippets.

The retrieval sits behind a `KnowledgeSearch` port.

## Consequences

- Works identically on the server and in the browser, with no extra service.
- Lexical matching misses some paraphrases. The drafting prompt asks Claude to say when the knowledge base does not cover a question, rather than guess.
- Hybrid or vector retrieval can be added later behind the same port.
