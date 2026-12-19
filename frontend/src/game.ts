export type Game = {
  id: string
  boardId: string
  name: string | null
  startsAt: string
  finishedAt: string | null
}

export type Player = { id: string; position: number; coins: number }
