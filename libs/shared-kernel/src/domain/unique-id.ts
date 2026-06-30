import { v4 as uuidv4 } from 'uuid';

export class UniqueId {
  private constructor(private readonly value: string) {}

  static create(id?: string): UniqueId {
    return new UniqueId(id ?? uuidv4());
  }

  toString(): string {
    return this.value;
  }

  equals(other: UniqueId): boolean {
    return this.value === other.value;
  }
}
