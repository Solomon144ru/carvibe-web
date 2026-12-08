
import { supabase } from './supabase'

// Регистрация организатора
export async function registerOrganizer(email, password, fullName) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName
      }
    }
  })

  if (error) throw error

  return {
    user: data.user,
    confirmationRequired: !data.session
  }
}

// Вход организатора
export async function loginOrganizer(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  })

  if (error) throw error

  return data.user
}

// Выход
export async function logoutOrganizer() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

// Получение текущего пользователя
export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser()

  if (error) throw error

  return data.user
}


export async function createOrganizerOrganization(user) {
  if (!user) throw new Error('Пользователь не авторизован')

  const { data: organization, error: organizationError } = await supabase
    .from('organizations')
    .insert({
      name: user.user_metadata?.full_name || user.email || 'Моя организация',
      created_by: user.id
    })
    .select()
    .single()

  if (organizationError) throw organizationError

  const { error: memberError } = await supabase
    .from('organization_members')
    .insert({
      organization_id: organization.id,
      user_id: user.id,
      role: 'owner'
    })

  if (memberError) throw memberError

  return organization
}

