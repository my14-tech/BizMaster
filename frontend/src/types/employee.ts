export interface Employee {
  id: string
  businessId: string
  name: string
  phone: string | null
  email: string | null
  address: string | null
  position: string
  salary: number | string
  joiningDate: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface EmployeeAttendance {
  id: string
  date: string
  status: 'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'REMOTE'
  checkIn: string | null
  checkOut: string | null
  overtimeHours: number | string
  overtimePay: number | string
  notes: string | null
}

export interface EmployeeLeave {
  id: string
  startDate: string
  endDate: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  reason: string
}

export interface SalaryPayment {
  id: string
  periodMonth: number
  periodYear: number
  amount: number | string
  overtimePay: number | string
  paidAt: string
  note: string | null
}

export interface EmployeeDetails extends Employee {
  attendance: EmployeeAttendance[]
  leaves: EmployeeLeave[]
  salaries: SalaryPayment[]
}

export interface EmployeeListData {
  employees: Employee[]
  pagination: { page: number; pageSize: number; total: number; totalPages: number }
}
