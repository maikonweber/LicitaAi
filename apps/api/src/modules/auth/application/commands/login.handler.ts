import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { AuthService } from '../auth.service';

export class LoginCommand {
  constructor(
    readonly email: string,
    readonly password: string,
  ) {}
}

@CommandHandler(LoginCommand)
export class LoginHandler implements ICommandHandler<LoginCommand> {
  constructor(private readonly auth: AuthService) {}

  execute(command: LoginCommand) {
    return this.auth.login(command.email, command.password);
  }
}
