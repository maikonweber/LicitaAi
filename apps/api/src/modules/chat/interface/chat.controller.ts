import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@licitamais/shared-kernel';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { CurrentTenant, CurrentUser, Roles } from '../../../common/decorators/auth.decorators';
import { ChatService } from '../application/chat.service';
import { AskDto, CreateSessionDto } from './dto/chat.dto';

@ApiTags('Chat IA')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'chat', version: '1' })
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post('sessions')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Criar sessão de chat (opcionalmente vinculada a uma licitação)' })
  createSession(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: { sub: string },
    @Body() dto: CreateSessionDto,
  ) {
    return this.chat.createSession({
      tenantId,
      userId: user.sub,
      licitacaoId: dto.licitacaoId,
      title: dto.title,
    });
  }

  @Get('sessions/:id/messages')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Histórico de mensagens' })
  messages(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.chat.listMessages(tenantId, id);
  }

  @Post('sessions/:id/messages')
  @Roles(Role.USER)
  @ApiOperation({ summary: 'Enviar pergunta (RAG + LLM)' })
  ask(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
    @Body() dto: AskDto,
  ) {
    return this.chat.ask({ tenantId, sessionId: id, question: dto.question });
  }
}
