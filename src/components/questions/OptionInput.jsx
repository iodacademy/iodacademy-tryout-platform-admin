"use client";

import ImageUploader from "./ImageUploader";

export default function OptionInput({ optionLabel, value, onChange, isCorrect, onSetCorrect, scoringType, score, onScoreChange, onImageUpload }) {
  return (
    <div className={`p-4 rounded-lg border transition-all flex flex-col gap-3 ${isCorrect ? 'bg-blue-50/50 border-primary' : 'bg-white/40 border-white/60 hover:border-slate-300'}`}>
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold ${isCorrect ? 'bg-primary text-white' : 'bg-slate-200 text-slate-600'}`}>
            {optionLabel}
          </div>
          <span className="text-sm font-semibold text-slate-600">Opsi Jawaban</span>
        </div>
        
        {scoringType !== 'weighted' ? (
          <label className="flex items-center gap-2 cursor-pointer">
            <input 
              type="radio" 
              name="correctOption" 
              checked={isCorrect}
              onChange={onSetCorrect}
              className="w-4 h-4 text-primary accent-primary"
            />
            <span className={`text-sm font-semibold ${isCorrect ? 'text-primary' : 'text-slate-500'}`}>
              Jawaban Benar
            </span>
          </label>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Poin (Bobot):</span>
            <input 
              type="number" 
              value={score}
              onChange={(e) => onScoreChange(parseInt(e.target.value) || 0)}
              className="glass-input w-20 text-center rounded px-2 py-1 text-sm font-semibold border-2 border-slate-300 focus:border-primary"
            />
          </div>
        )}
      </div>
      
      <textarea
        value={value.text}
        onChange={(e) => onChange('text', e.target.value)}
        className="glass-input w-full rounded-md px-3 py-2 text-sm text-on-surface resize-none"
        placeholder="Teks jawaban..."
        rows="2"
      ></textarea>
      
      <div className="w-1/3">
        <ImageUploader 
          label="Gambar Opsi" 
          currentImage={value.image} 
          onUpload={(file, url) => onChange('image', url)} 
        />
      </div>
    </div>
  );
}
