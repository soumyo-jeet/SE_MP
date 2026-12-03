import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { parseServerDate } from './dates';
import {
  LoginResponse,
  SignupRequest,
  Staff,
  StaffDepartment,
  StaffRequest,
  Ticket,
  TicketDto,
  TicketRequest,
  TicketStatusUpdate,
} from './models';

const API = environment.apiUrl;

/** Fixes the server's `catagory` spelling and parses the timestamp. */
export function toTicket(dto: TicketDto): Ticket {
  const { catagory, createdAt, ...rest } = dto;
  return {
    ...rest,
    category: catagory,
    createdAt: parseServerDate(createdAt),
    staffId: dto.staffId ?? null,
    staffName: dto.staffName ?? null,
    staffEmail: dto.staffEmail ?? null,
  };
}

const toTickets = map((list: TicketDto[]) => list.map(toTicket));
const toStaffList = map((list: Staff[]) => list.map(stripStaff));

/** The staff endpoints include the password hash; never keep it around. */
function stripStaff(staff: Staff): Staff {
  return {
    id: staff.id,
    username: staff.username,
    email: staff.email,
    status: staff.status,
    department: staff.department,
  };
}

/** /api/auth/** — public endpoints. */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${API}/auth/login`, { email, password });
  }

  /** POST /auth/signup — regular user accounts. */
  signup(body: SignupRequest): Observable<unknown> {
    return this.http.post(`${API}/auth/signup`, body);
  }

  /** POST /auth/admin/signup — administrator accounts. */
  adminSignup(body: SignupRequest): Observable<unknown> {
    return this.http.post(`${API}/auth/admin/signup`, body);
  }

  /** GET /auth/otp — emails a six-character code. Responds with plain text. */
  sendOtp(email: string): Observable<string> {
    return this.http.get(`${API}/auth/otp`, { params: new HttpParams().set('email', email), responseType: 'text' });
  }

  /** GET /auth/verify — responds with a bare JSON boolean. */
  verifyOtp(email: string, otp: string): Observable<boolean> {
    return this.http.get<boolean>(`${API}/auth/verify`, {
      params: new HttpParams().set('email', email).set('otp', otp),
    });
  }
}

/** /api/user/** — role USER. */
@Injectable({ providedIn: 'root' })
export class UserApi {
  private readonly http = inject(HttpClient);

  tickets(): Observable<Ticket[]> {
    return this.http.get<TicketDto[]>(`${API}/user/tickets`).pipe(toTickets);
  }

  /** Note: the server's path variable is mis-declared, so this can fail with a 500. */
  ticket(id: number): Observable<Ticket> {
    return this.http.get<TicketDto>(`${API}/user/ticket/${id}`).pipe(map(toTicket));
  }

  createTicket(body: TicketRequest): Observable<Ticket> {
    return this.http.post<TicketDto>(`${API}/user/ticket`, body).pipe(map(toTicket));
  }

  /** Note: same path-variable problem as `ticket()`. Responds with plain text. */
  deleteTicket(id: number): Observable<string> {
    return this.http.delete(`${API}/user/ticket/${id}`, { responseType: 'text' });
  }
}

/** /api/staff/** — role STAFF. */
@Injectable({ providedIn: 'root' })
export class StaffApi {
  private readonly http = inject(HttpClient);

  tickets(): Observable<Ticket[]> {
    return this.http.get<TicketDto[]>(`${API}/staff/tickets`).pipe(toTickets);
  }

  ticket(id: number): Observable<Ticket> {
    return this.http.get<TicketDto>(`${API}/staff/ticket/${id}`).pipe(map(toTicket));
  }

  /** Changes the status and emails the ticket owner. */
  updateStatus(id: number, body: TicketStatusUpdate): Observable<Ticket> {
    return this.http.put<TicketDto>(`${API}/staff/ticket/${id}`, body).pipe(map(toTicket));
  }
}

/** /api/admin/** — role ADMIN. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);

  tickets(): Observable<Ticket[]> {
    return this.http.get<TicketDto[]>(`${API}/admin/tickets`).pipe(toTickets);
  }

  ticket(id: number): Observable<Ticket> {
    return this.http.get<TicketDto>(`${API}/admin/ticket/${id}`).pipe(map(toTicket));
  }

  /** Responds with plain text. */
  deleteTicket(id: number): Observable<string> {
    return this.http.delete(`${API}/admin/ticket/${id}`, { responseType: 'text' });
  }

  staffs(): Observable<Staff[]> {
    return this.http.get<Staff[]>(`${API}/admin/staffs`).pipe(toStaffList);
  }

  /** Active staff in one department only. */
  activeStaffIn(department: StaffDepartment): Observable<Staff[]> {
    return this.http.get<Staff[]>(`${API}/admin/staffs/${department}`).pipe(toStaffList);
  }

  createStaff(body: StaffRequest): Observable<Staff> {
    return this.http.post<Staff>(`${API}/admin/staff`, body).pipe(map(stripStaff));
  }

  /** First assignment of an OPEN ticket. */
  assign(ticketId: number, staffId: number): Observable<Ticket> {
    return this.http.put<TicketDto>(`${API}/admin/ticket/assign`, null, { params: this.ids(ticketId, staffId) }).pipe(map(toTicket));
  }

  /** Move an already-assigned ticket to someone else. */
  reassign(ticketId: number, staffId: number): Observable<Ticket> {
    return this.http.put<TicketDto>(`${API}/admin/ticket/reassign`, null, { params: this.ids(ticketId, staffId) }).pipe(map(toTicket));
  }

  private ids(ticketId: number, staffId: number): HttpParams {
    return new HttpParams().set('ticket-id', ticketId).set('staff-id', staffId);
  }
}

/**
 * /api/ticket/** — open to any signed-in role, with no ownership check on the server.
 * The UI deliberately uses the role-scoped endpoints above; these are here for completeness.
 */
@Injectable({ providedIn: 'root' })
export class TicketApi {
  private readonly http = inject(HttpClient);

  all(): Observable<Ticket[]> {
    return this.http.get<TicketDto[]>(`${API}/ticket`).pipe(toTickets);
  }

  byId(id: number): Observable<Ticket> {
    return this.http.get<TicketDto>(`${API}/ticket/${id}`).pipe(map(toTicket));
  }
}
