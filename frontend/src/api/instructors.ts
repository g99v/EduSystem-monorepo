import { api } from './client'

export type Instructor = {
  id: number
  firstName: string
  lastName: string
  userId: number
  email: string
  role: 'INSTRUCTOR'
}

export type CreateInstructorRequest = {
  firstName: string
  lastName: string
  email: string
  password: string
}

export async function getInstructors() {
  const response = await api.get<Instructor[]>('/api/instructors')
  return response.data
}

export async function createInstructor(instructor: CreateInstructorRequest) {
  const response = await api.post<Instructor>('/api/instructors', instructor)
  return response.data
}
