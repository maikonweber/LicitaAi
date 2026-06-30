export abstract class Entity<T> {
  protected readonly props: T;
  protected readonly _id: string;

  constructor(props: T, id: string) {
    this.props = props;
    this._id = id;
  }

  get id(): string {
    return this._id;
  }

  equals(other?: Entity<T>): boolean {
    if (!other) return false;
    return this._id === other._id;
  }
}
