export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  'public': {
    Tables: {
      'boards': {
        Row: {
          'created_at': string
          'id': string
          'name': string
          'updated_at': string
        }
        ComputedFields: never
        Insert: {
          'created_at'?: string
          'id'?: string
          'name': string
          'updated_at'?: string
        }
        Update: {
          'created_at'?: string
          'id'?: string
          'name'?: string
          'updated_at'?: string
        }
        Relationships: []
      }
      'dice_rolls': {
        Row: {
          'created_at': string
          'id': string
          'max': number
          'min': number
          'value': number
        }
        ComputedFields: never
        Insert: {
          'created_at'?: string
          'id'?: string
          'max': number
          'min': number
          'value': number
        }
        Update: {
          'created_at'?: string
          'id'?: string
          'max'?: number
          'min'?: number
          'value'?: number
        }
        Relationships: []
      }
      'games': {
        Row: {
          'board_id': string
          'created_at': string
          'finished_at': string | null
          'id': string
          'name': string | null
          'starts_at': string
          'updated_at': string
        }
        ComputedFields: never
        Insert: {
          'board_id': string
          'created_at'?: string
          'finished_at'?: string | null
          'id'?: string
          'name'?: string | null
          'starts_at': string
          'updated_at'?: string
        }
        Update: {
          'board_id'?: string
          'created_at'?: string
          'finished_at'?: string | null
          'id'?: string
          'name'?: string | null
          'starts_at'?: string
          'updated_at'?: string
        }
        Relationships: [
          {
            foreignKeyName: 'games_board_id_fkey'
            columns: ['board_id']
            isOneToOne: false
            referencedRelation: 'boards'
            referencedColumns: ['id']
          },
        ]
      }
      'player_movements': {
        Row: {
          'created_at': string
          'dice_roll_id': string
          'id': string
          'player_id': string
        }
        ComputedFields: never
        Insert: {
          'created_at'?: string
          'dice_roll_id': string
          'id'?: string
          'player_id': string
        }
        Update: {
          'created_at'?: string
          'dice_roll_id'?: string
          'id'?: string
          'player_id'?: string
        }
        Relationships: [
          {
            foreignKeyName: 'player_movements_dice_roll_id_fkey'
            columns: ['dice_roll_id']
            isOneToOne: false
            referencedRelation: 'dice_rolls'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'player_movements_player_id_fkey'
            columns: ['player_id']
            isOneToOne: false
            referencedRelation: 'players'
            referencedColumns: ['id']
          },
        ]
      }
      'players': {
        Row: {
          'coins': number
          'created_at': string
          'game_id': string
          'id': string
          'position': number
          'updated_at': string
          'user_id': string
        }
        ComputedFields: never
        Insert: {
          'coins'?: number
          'created_at'?: string
          'game_id': string
          'id'?: string
          'position'?: number
          'updated_at'?: string
          'user_id': string
        }
        Update: {
          'coins'?: number
          'created_at'?: string
          'game_id'?: string
          'id'?: string
          'position'?: number
          'updated_at'?: string
          'user_id'?: string
        }
        Relationships: [
          {
            foreignKeyName: 'players_game_id_fkey'
            columns: ['game_id']
            isOneToOne: false
            referencedRelation: 'games'
            referencedColumns: ['id']
          },
        ]
      }
      'tiles': {
        Row: {
          'board_id': string
          'created_at': string
          'id': string
          'kind': Database['public']['Enums']['tile_kind']
          'position': number
          'updated_at': string
        }
        ComputedFields: never
        Insert: {
          'board_id': string
          'created_at'?: string
          'id'?: string
          'kind': Database['public']['Enums']['tile_kind']
          'position': number
          'updated_at'?: string
        }
        Update: {
          'board_id'?: string
          'created_at'?: string
          'id'?: string
          'kind'?: Database['public']['Enums']['tile_kind']
          'position'?: number
          'updated_at'?: string
        }
        Relationships: [
          {
            foreignKeyName: 'tiles_board_id_fkey'
            columns: ['board_id']
            isOneToOne: false
            referencedRelation: 'boards'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      'tile_kind': 'give_coins' | 'take_coins'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  } ? keyof (
      & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
      & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views']
    )
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals } ? (
    & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views']
  )[TableName] extends {
    Row: infer R
  } ? R
  : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    } ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  } ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
    Insert: infer I
  } ? I
  : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    } ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  } ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
    Update: infer U
  } ? U
  : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    } ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  } ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  } ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  'public': {
    Enums: {
      'tile_kind': ['give_coins', 'take_coins'],
    },
  },
} as const
