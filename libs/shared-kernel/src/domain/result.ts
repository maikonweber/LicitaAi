export class Result<T, E = Error> {
  private constructor(
    readonly isSuccess: boolean,
    readonly value?: T,
    readonly error?: E,
  ) {}

  static ok<T>(value: T): Result<T> {
    return new Result(true, value);
  }

  static fail<E>(error: E): Result<never, E> {
    return new Result<never, E>(false, undefined, error);
  }
}
