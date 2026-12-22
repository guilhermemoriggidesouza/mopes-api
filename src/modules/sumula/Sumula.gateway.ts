import { SumulaService } from './Sumula.service';
import { AuthService } from '../auth/auth.service';
import { Role } from 'src/infra/role.enum';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { sumulaRoom } from './sumula.room';

@WebSocketGateway({ cors: true })
export class SumulaGateway implements OnGatewayInit {
  constructor(
    private readonly sumulaService: SumulaService,
    private readonly authService: AuthService,
  ) {}

  @WebSocketServer()
  server: Server;

  // Autentica no handshake, antes da conexão abrir: sem token de admin
  // o cliente nem conecta (recebe connect_error "unauthorized").
  afterInit(server: Server) {
    server.use(async (socket, next) => {
      const user = await this.authService.userFromToken(
        socket.handshake.auth?.token,
      );
      if (user?.role !== Role.Admin) {
        return next(new Error('unauthorized'));
      }
      socket.data.user = user;
      next();
    });
  }

  @SubscribeMessage('join')
  join(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { sumulaId: string },
  ): void {
    if (!data?.sumulaId) return;
    client.join(sumulaRoom(data.sumulaId));
  }

  @SubscribeMessage('leave')
  leave(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { sumulaId: string },
  ): void {
    if (!data?.sumulaId) return;
    client.leave(sumulaRoom(data.sumulaId));
  }

  @SubscribeMessage('refresh')
  async findAll(@MessageBody() data: { sumulaId: string }): Promise<void> {
    if (!data?.sumulaId) return;
    const gameStatus = await this.sumulaService.getGameStatus({
      id: data.sumulaId,
    });
    this.server
      .to(sumulaRoom(data.sumulaId))
      .emit(`sync:${data.sumulaId}`, gameStatus);
  }
}
