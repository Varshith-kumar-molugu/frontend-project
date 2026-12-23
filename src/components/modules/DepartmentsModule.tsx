import React, { useState } from 'react';
import { Building2, Edit2, Plus, Trash2 } from 'lucide-react';
import { useSms } from '../../context/SmsContext';
import { Department } from '../../types/sms';
import { ConfirmDialog, EmptyState, Modal } from '../ui/CommonUI';

const EMPTY_DEPT: Omit<Department, 'id'> = {
  code: '',
  name: '',
  headFacultyId: '',
  establishedYear: 2020,
  totalSemesters: 8,
  description: '',
};

export function DepartmentsModule() {
  const { db, upsertDepartment, deleteDepartment } = useSms();
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Department, 'id'>>(EMPTY_DEPT);
  const [deletingDept, setDeletingDept] = useState<Department | null>(null);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_DEPT);
    setFormOpen(true);
  };

  const openEdit = (dept: Department) => {
    setEditingId(dept.id);
    const { id: _id, ...rest } = dept;
    setForm(rest);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) return;
    upsertDepartment({
      ...form,
      id: editingId ?? undefined,
      headFacultyId: form.headFacultyId || undefined,
    });
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900 tracking-tight">
            Departments & Semesters
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Organize institutional academic departments, heads of department, and semester structures.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Department
        </button>
      </div>

      {db.departments.length === 0 ? (
        <EmptyState
          icon={<Building2 className="w-5 h-5" />}
          title="No departments configured"
          description="Create an academic department to organize students, faculty, and courses."
          actionLabel="Add Department"
          onAction={openAdd}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {db.departments.map((dept) => {
            const hod = db.faculty.find((f) => f.id === dept.headFacultyId);
            const stuCount = db.students.filter((s) => s.departmentId === dept.id).length;
            const facCount = db.faculty.filter((f) => f.departmentId === dept.id).length;
            const crsCount = db.courses.filter((c) => c.departmentId === dept.id).length;
            return (
              <div key={dept.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono font-semibold text-indigo-800">
                        {dept.code} · Est. {dept.establishedYear}
                      </div>
                      <h3 className="text-base font-display font-semibold text-slate-900 mt-1">
                        {dept.name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(dept)}
                        aria-label={`Edit ${dept.name}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-indigo-800 hover:bg-indigo-50"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingDept(dept)}
                        aria-label={`Delete ${dept.name}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{dept.description}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-4 gap-2 text-xs">
                  <div>
                    <span className="text-slate-400 block">Students</span>
                    <span className="font-semibold text-slate-900 tabular-nums">{stuCount}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Faculty</span>
                    <span className="font-semibold text-slate-900 tabular-nums">{facCount}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Courses</span>
                    <span className="font-semibold text-slate-900 tabular-nums">{crsCount}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Semesters</span>
                    <span className="font-semibold text-slate-900 tabular-nums">{dept.totalSemesters}</span>
                  </div>
                </div>
                <div className="mt-3 text-xs text-slate-500">
                  Department Head: <span className="font-medium text-slate-800">{hod?.fullName ?? 'Unassigned'}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Department' : 'Create Department'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Code *</label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="e.g. CSE"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Department Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Head of Department</label>
              <select
                value={form.headFacultyId ?? ''}
                onChange={(e) => setForm({ ...form, headFacultyId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              >
                <option value="">Unassigned</option>
                {db.faculty.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Total Semesters</label>
              <input
                type="number"
                min={2}
                max={12}
                value={form.totalSemesters}
                onChange={(e) => setForm({ ...form, totalSemesters: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Established Year</label>
              <input
                type="number"
                min={1900}
                max={2030}
                value={form.establishedYear}
                onChange={(e) => setForm({ ...form, establishedYear: Number(e.target.value) })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-indigo-800 hover:bg-indigo-900 rounded-lg"
            >
              {editingId ? 'Save Changes' : 'Create Department'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingDept)}
        title="Delete Department"
        message={`Delete ${deletingDept?.name ?? ''}? Existing courses and students linked to this department should be reassigned first.`}
        onCancel={() => setDeletingDept(null)}
        onConfirm={() => {
          if (deletingDept) deleteDepartment(deletingDept.id);
          setDeletingDept(null);
        }}
      />
    </div>
  );
}
