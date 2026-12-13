import { useEffect, useState } from 'react';
import { doctorApi } from '../api/client.js';
import Navbar from '../components/Navbar.jsx';
import ReportSummaryView from '../components/ReportSummaryView.jsx';
import { getTodayLocalDate } from '../utils/readings.js';

export default function DoctorDashboardPage() {
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [selectedDate, setSelectedDate] = useState(getTodayLocalDate);
  const [report, setReport] = useState(null);

  const [patientsLoading, setPatientsLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState('');

  const [assignEmail, setAssignEmail] = useState('');
  const [assignError, setAssignError] = useState('');
  const [assignSuccess, setAssignSuccess] = useState('');
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadPatients() {
      setPatientsLoading(true);
      try {
        const data = await doctorApi.listPatients();
        if (!cancelled) {
          setPatients(data.patients);
          if (data.patients.length > 0) {
            setSelectedPatientId((prev) => prev ?? data.patients[0].id);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setPatientsLoading(false);
        }
      }
    }

    loadPatients();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedPatientId) {
      return undefined;
    }

    let cancelled = false;

    async function loadPatientReport() {
      setReportLoading(true);
      setError('');
      try {
        const data = await doctorApi.getPatientReports(selectedPatientId, selectedDate);
        if (!cancelled) {
          setReport(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
          setReport(null);
        }
      } finally {
        if (!cancelled) {
          setReportLoading(false);
        }
      }
    }

    loadPatientReport();
    return () => {
      cancelled = true;
    };
  }, [selectedPatientId, selectedDate]);

  async function handleAssignPatient(event) {
    event.preventDefault();
    setAssignError('');
    setAssignSuccess('');

    if (!assignEmail.trim()) {
      setAssignError('Please enter a patient email address.');
      return;
    }

    setAssigning(true);
    try {
      const res = await doctorApi.assignPatient(assignEmail.trim());
      setAssignEmail('');
      setAssignSuccess(`Assigned ${res.patient.name}.`);
      const listRes = await doctorApi.listPatients();
      setPatients(listRes.patients);
      setSelectedPatientId(res.patient.id);
    } catch (err) {
      setAssignError(err.message);
    } finally {
      setAssigning(false);
    }
  }

  const selectedPatient = patients.find((p) => p.id === selectedPatientId) || null;
  const today = getTodayLocalDate();

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Doctor Portal</h1>
            <p className="mt-1 text-sm text-slate-600">
              View daily, month-to-date, and monthly glucose reports for your assigned patients.
            </p>
          </div>

          {selectedPatient && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
              <label htmlFor="doctor-report-date" className="text-xs font-medium text-slate-600">
                Selected date:
              </label>
              <input
                id="doctor-report-date"
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedDate(e.target.value);
                  }
                }}
                className="rounded-md border border-slate-300 px-2.5 py-1 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
              {selectedDate !== today && (
                <button
                  type="button"
                  onClick={() => setSelectedDate(today)}
                  className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                >
                  Today
                </button>
              )}
            </div>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <aside className="space-y-5 lg:col-span-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Assigned Patients</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {patients.length} patient{patients.length === 1 ? '' : 's'} assigned
              </p>

              {patientsLoading ? (
                <p className="mt-4 text-sm text-slate-500">Loading patients...</p>
              ) : patients.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-600">
                  No patients assigned yet. Assign a patient below using their email.
                </p>
              ) : (
                <ul className="mt-4 space-y-2">
                  {patients.map((patient) => {
                    const isSelected = patient.id === selectedPatientId;
                    return (
                      <li key={patient.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedPatientId(patient.id)}
                          className={`w-full rounded-xl border p-3 text-left transition-colors ${
                            isSelected
                              ? 'border-teal-600 bg-teal-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {patient.name}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                              {patient.readingCount} readings
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">{patient.email}</p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Assign Patient</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Link an existing patient account by email address.
              </p>

              {assignError && (
                <div
                  role="alert"
                  className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                >
                  {assignError}
                </div>
              )}

              {assignSuccess && (
                <div
                  role="status"
                  className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
                >
                  {assignSuccess}
                </div>
              )}

              <form noValidate onSubmit={handleAssignPatient} className="mt-3 space-y-3">
                <div>
                  <label htmlFor="assign-email" className="block text-xs font-medium text-slate-700">
                    Patient email
                  </label>
                  <input
                    id="assign-email"
                    type="email"
                    value={assignEmail}
                    onChange={(e) => setAssignEmail(e.target.value)}
                    placeholder="patient@example.com"
                    className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={assigning}
                  className="w-full rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {assigning ? 'Assigning...' : 'Assign patient'}
                </button>
              </form>
            </section>
          </aside>

          <div className="lg:col-span-8">
            {error && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {!selectedPatient ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
                Select an assigned patient to view their glucose reports.
              </div>
            ) : reportLoading && !report ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 shadow-sm">
                Loading patient reports...
              </div>
            ) : (
              <div className="space-y-5">
                <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
                  <p className="text-xs font-medium uppercase tracking-wide text-teal-700">
                    Viewing Patient Report
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                    {selectedPatient.name}
                  </h2>
                  <p className="text-xs text-slate-500">{selectedPatient.email}</p>
                </div>

                <ReportSummaryView report={report} />
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
