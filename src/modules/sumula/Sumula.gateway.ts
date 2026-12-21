import { SumulaService } from './Sumula.service';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { sumulaRoom } from './sumula.room';

@WebSocketGateway({ cors: true })
export class SumulaGateway {
  constructor(private readonly sumulaService: SumulaService) {}

  @WebSocketServer()
  server: Server;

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
