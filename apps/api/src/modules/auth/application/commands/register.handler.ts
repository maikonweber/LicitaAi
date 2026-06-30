import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { AuthService } from '../auth.service';

export class RegisterCommand {
  constructor(
    readonly email: string,
    readonly password: string,
    readonly name: string,
    readonly orgName: string,
  ) {}
}

@CommandHandler(RegisterCommand)
export class RegisterHandler implements ICommandHandler<RegisterCommand> {
  constructor(private readonly auth: AuthService) {}

  execute(command: RegisterCommand) {
    return this.auth.register({
      email: command.email,
      password: command.password,
      name: command.name,
      orgName: command.orgName,
    });
  }
}
