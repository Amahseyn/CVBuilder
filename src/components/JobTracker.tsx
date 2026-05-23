'use client';

import { useState } from 'react';
import { useStore, JobApplication } from '@/store/useStore';
import { Briefcase, Building, MapPin, DollarSign, Calendar, Edit2, Trash2, Plus, FileText, Mail, Contact } from 'lucide-react';

const STATUS_COLORS: Record<string, string> = {
  Draft: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
  Applied: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  Interviewing: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  Offer: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  Rejected: 'bg-red-500/20 text-red-400 border-red-500/30',
};

export default function JobTracker() {
  const { jobs, addJob, updateJob, deleteJob } = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<JobApplication>>({});

  const handleOpenForm = (job?: JobApplication) => {
    if (job) {
      setEditingId(job.id);
      setFormData(job);
    } else {
      setEditingId('new');
      setFormData({ status: 'Draft' });
    }
  };

  const handleSave = () => {
    if (editingId === 'new') {
      addJob(formData as Omit<JobApplication, 'id' | 'dateAdded'>);
    } else if (editingId) {
      updateJob(editingId, formData);
    }
    setEditingId(null);
  };

  if (editingId) {
    return (
      <div className="p-6 max-w-3xl mx-auto space-y-6 animate-fade-in pb-20">
        <div className="flex items-center justify-between border-b border-surface-border pb-4">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-brand-400" />
            {editingId === 'new' ? 'New Application' : 'Edit Application'}
          </h2>
          <button onClick={() => setEditingId(null)} className="btn-secondary">Cancel</button>
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Company Name</label>
            <input className="input" value={formData.company || ''} onChange={e => setFormData({ ...formData, company: e.target.value })} />
          </div>
          <div>
            <label className="label">Job Title</label>
            <input className="input" value={formData.title || ''} onChange={e => setFormData({ ...formData, title: e.target.value })} />
          </div>
          <div>
            <label className="label">Location</label>
            <input className="input" value={formData.location || ''} onChange={e => setFormData({ ...formData, location: e.target.value })} />
          </div>
          <div>
            <label className="label">Salary Range</label>
            <input className="input" value={formData.salary || ''} onChange={e => setFormData({ ...formData, salary: e.target.value })} />
          </div>
          <div className="col-span-2">
            <label className="label">Status</label>
            <select className="input" value={formData.status || 'Draft'} onChange={e => setFormData({ ...formData, status: e.target.value as any })}>
              {Object.keys(STATUS_COLORS).map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="col-span-2">
            <label className="label">Job Description / Link</label>
            <textarea className="input" rows={3} value={formData.description || ''} onChange={e => setFormData({ ...formData, description: e.target.value })} />
          </div>
          <div className="col-span-2">
            <label className="label">Applicant Contact Information</label>
            <input className="input" value={formData.contactInfo || ''} onChange={e => setFormData({ ...formData, contactInfo: e.target.value })} />
          </div>
          <div className="col-span-2">
            <label className="label">Resume (Text/Link)</label>
            <textarea className="input" rows={2} value={formData.resumeText || ''} onChange={e => setFormData({ ...formData, resumeText: e.target.value })} />
          </div>
          <div className="col-span-2">
            <label className="label">Cover Letter (Text/Link)</label>
            <textarea className="input" rows={2} value={formData.coverLetterText || ''} onChange={e => setFormData({ ...formData, coverLetterText: e.target.value })} />
          </div>
          <div className="col-span-2">
            <label className="label">Personal Notes</label>
            <textarea className="input" rows={3} value={formData.notes || ''} onChange={e => setFormData({ ...formData, notes: e.target.value })} />
          </div>
        </div>

        <button onClick={handleSave} className="btn-primary w-full justify-center">Save Application</button>
      </div>
    );
  }

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-white">Job Tracker</h2>
          <p className="text-sm text-gray-500">Manage your job search and applications</p>
        </div>
        <button onClick={() => handleOpenForm()} className="btn-primary">
          <Plus className="w-4 h-4" /> Add Job
        </button>
      </div>

      {jobs.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center mt-20 p-8 card border-dashed border-2 bg-transparent">
          <Briefcase className="w-12 h-12 text-surface-muted mb-4" />
          <h3 className="text-lg font-semibold text-gray-300">No applications yet</h3>
          <p className="text-sm text-gray-500 max-w-md mt-2">
            Keep track of where you applied, interview dates, and offer details in one place.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {jobs.map(job => (
            <div key={job.id} className="card p-4 hover:border-brand-500/50 transition-colors group">
              <div className="flex items-start justify-between mb-3">
                <div className="min-w-0 pr-2">
                  <h3 className="font-bold text-white truncate">{job.title || 'Untitled Role'}</h3>
                  <p className="text-sm text-gray-400 flex items-center gap-1 mt-0.5 truncate">
                    <Building className="w-3.5 h-3.5" /> {job.company || 'Unknown Company'}
                  </p>
                </div>
                <span className={`chip border text-xs shrink-0 ${STATUS_COLORS[job.status] || STATUS_COLORS.Draft}`}>
                  {job.status}
                </span>
              </div>

              <div className="space-y-2 mb-4 text-xs text-gray-400">
                {job.location && (
                  <div className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5" /> {job.location}</div>
                )}
                {job.salary && (
                  <div className="flex items-center gap-2"><DollarSign className="w-3.5 h-3.5" /> {job.salary}</div>
                )}
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5" /> 
                  Added: {new Date(job.dateAdded).toLocaleDateString()}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-surface-border">
                <button onClick={() => handleOpenForm(job)} className="btn-secondary flex-1 py-1.5 text-xs bg-transparent">
                  <Edit2 className="w-3.5 h-3.5" /> Edit
                </button>
                <button onClick={() => deleteJob(job.id)} className="btn-secondary py-1.5 text-xs bg-transparent text-red-400 hover:text-red-300 hover:border-red-500/50">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
