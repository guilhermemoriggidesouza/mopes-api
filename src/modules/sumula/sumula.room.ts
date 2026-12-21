// Nome da room do socket.io de uma súmula.
// Só quem está vendo aquela súmula recebe os eventos dela.
export const sumulaRoom = (sumulaId: string | number) => `sumula:${sumulaId}`;
