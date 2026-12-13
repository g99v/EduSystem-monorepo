import { useEffect, useState, type SubmitEvent } from 'react'
import { errorMessage } from '../api/auth'
import { createCourse, getCourses, type Course } from '../api/courses'
import { createInstructor, getInstructors, type Instructor } from '../api/instructors'
import { useAuth } from '../auth/AuthContext'

export function AdminDashboard() {
  const { signOut } = useAuth()
  const [instructors, setInstructors] = useState<Instructor[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [instructorBusy, setInstructorBusy] = useState(false)
  const [instructorError, setInstructorError] = useState('')
  const [instructorNotice, setInstructorNotice] = useState('')

  const [courseBusy, setCourseBusy] = useState(false)
  const [courseError, setCourseError] = useState('')
  const [courseNotice, setCourseNotice] = useState('')

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const [loadedInstructors, loadedCourses] = await Promise.all([
          getInstructors(),
          getCourses(),
        ])
        if (cancelled) return
        setInstructors(loadedInstructors)
        setCourses(loadedCourses)
      } catch (cause) {
        if (!cancelled) setLoadError(errorMessage(cause))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  async function handleCreateInstructor(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    setInstructorBusy(true)
    setInstructorError('')
    setInstructorNotice('')

    try {
      const created = await createInstructor({
        firstName: String(form.get('firstName') ?? '').trim(),
        lastName: String(form.get('lastName') ?? '').trim(),
        email: String(form.get('email') ?? '').trim(),
        password: String(form.get('password') ?? ''),
      })
      setInstructors((current) => [...current, created])
      formElement.reset()
      setInstructorNotice(`Created instructor ${created.firstName} ${created.lastName}.`)
    } catch (cause) {
      setInstructorError(errorMessage(cause))
    } finally {
      setInstructorBusy(false)
    }
  }

  async function handleCreateCourse(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const instructorId = Number(form.get('instructorId'))
    setCourseBusy(true)
    setCourseError('')
    setCourseNotice('')

    try {
      const created = await createCourse({
        name: String(form.get('name') ?? '').trim(),
        description: String(form.get('description') ?? '').trim() || null,
        teacherName: String(form.get('teacherName') ?? '').trim(),
        instructorId: instructorId > 0 ? instructorId : null,
      })
      setCourses((current) => [...current, created])
      formElement.reset()
      setCourseNotice(`Created course ${created.name}.`)
    } catch (cause) {
      setCourseError(errorMessage(cause))
    } finally {
      setCourseBusy(false)
    }
  }

  async function handleSignOut() {
    try {
      await signOut()
    } catch (cause) {
      setLoadError(errorMessage(cause))
    }
  }

  return (
    <main>
      <header>
        <h1>Admin Dashboard</h1>
        <button type="button" onClick={handleSignOut}>Sign out</button>
      </header>

      {loading && <p>Loading...</p>}
      {loadError && <p role="alert">{loadError}</p>}

      <hr />

      <section>
        <h2>Create instructor account</h2>
        <form onSubmit={handleCreateInstructor}>
          <p>
            <label htmlFor="instructorFirstName">First name</label>
            <input
              id="instructorFirstName"
              name="firstName"
              maxLength={20}
              autoComplete="given-name"
              required
            />
          </p>
          <p>
            <label htmlFor="instructorLastName">Last name</label>
            <input
              id="instructorLastName"
              name="lastName"
              maxLength={255}
              autoComplete="family-name"
              required
            />
          </p>
          <p>
            <label htmlFor="instructorEmail">Email</label>
            <input
              id="instructorEmail"
              name="email"
              type="email"
              maxLength={255}
              autoComplete="email"
              required
            />
          </p>
          <p>
            <label htmlFor="instructorPassword">Password</label>
            <input
              id="instructorPassword"
              name="password"
              type="password"
              minLength={8}
              autoComplete="new-password"
              required
            />
          </p>
          <button type="submit" disabled={instructorBusy}>
            {instructorBusy ? 'Creating...' : 'Create instructor'}
          </button>
        </form>
        {instructorNotice && <p>{instructorNotice}</p>}
        {instructorError && <p role="alert">{instructorError}</p>}
      </section>

      <hr />

      <section>
        <h2>Create course</h2>
        <form onSubmit={handleCreateCourse}>
          <p>
            <label htmlFor="courseName">Course name</label>
            <input id="courseName" name="name" maxLength={100} required />
          </p>
          <p>
            <label htmlFor="courseDescription">Description</label>
            <textarea id="courseDescription" name="description" maxLength={1000} />
          </p>
          <p>
            <label htmlFor="courseTeacherName">Teacher name</label>
            <input id="courseTeacherName" name="teacherName" maxLength={100} required />
          </p>
          <p>
            <label htmlFor="courseInstructor">Instructor</label>
            <select
              id="courseInstructor"
              name="instructorId"
              required
              disabled={instructors.length === 0}
            >
              <option value="">Select an instructor</option>
              {instructors.map((instructor) => (
                <option key={instructor.id} value={instructor.id}>
                  {instructor.firstName} {instructor.lastName} ({instructor.email})
                </option>
              ))}
            </select>
          </p>
          {instructors.length === 0 && <p>Create an instructor account first.</p>}
          <button type="submit" disabled={courseBusy || instructors.length === 0}>
            {courseBusy ? 'Creating...' : 'Create course'}
          </button>
        </form>
        {courseNotice && <p>{courseNotice}</p>}
        {courseError && <p role="alert">{courseError}</p>}
      </section>

      <hr />

      <section>
        <h2>Instructors</h2>
        {instructors.length === 0 ? (
          <p>No instructors yet.</p>
        ) : (
          <ul>
            {instructors.map((instructor) => (
              <li key={instructor.id}>
                {instructor.firstName} {instructor.lastName} ({instructor.email})
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Courses</h2>
        {courses.length === 0 ? (
          <p>No courses yet.</p>
        ) : (
          <ul>
            {courses.map((course) => (
              <li key={course.id}>
                {course.name} — {course.instructorName ?? 'No instructor assigned'}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
