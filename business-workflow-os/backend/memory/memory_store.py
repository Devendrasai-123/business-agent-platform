"""Long-term and short-term memory read/write helpers."""

from dataclasses import dataclass, field


@dataclass
class MemoryStore:
    short_term: dict[str, object] = field(default_factory=dict)
    long_term: dict[str, object] = field(default_factory=dict)

    def read(self, key: str, scope: str = "short") -> object | None:
        store = self.long_term if scope == "long" else self.short_term
        return store.get(key)

    def write(self, key: str, value: object, scope: str = "short") -> None:
        store = self.long_term if scope == "long" else self.short_term
        store[key] = value
