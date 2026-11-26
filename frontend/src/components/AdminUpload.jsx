import { useParams, NavLink } from "react-router";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import axios from "axios";
import { UploadCloud, Film } from "lucide-react";
import axiosClient, { errorMessage } from "../utils/axiosClient";
import { AdminShell } from "./AdminShell";
import { Notice, Spinner } from "./ui";

const MAX = 100 * 1024 * 1024;

const formatFileSize = (bytes) => {
  if (!bytes) return "0 B";
  const k = 1024, sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / k ** i).toFixed(1))} ${sizes[i]}`;
};

const formatDuration = (s = 0) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, "0")}`;

function AdminUpload() {
  const { problemId } = useParams();
  const [title, setTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploaded, setUploaded] = useState(null);
  const [dragging, setDragging] = useState(false);

  const { register, handleSubmit, watch, setValue, formState: { errors }, reset, setError, clearErrors } = useForm();
  const file = watch("videoFile")?.[0];

  useEffect(() => {
    axiosClient.get(`/problem/problemById/${problemId}`).then(({ data }) => setTitle(data.title)).catch(() => {});
  }, [problemId]);

  const onSubmit = async (data) => {
    const f = data.videoFile[0];
    setUploading(true);
    setProgress(0);
    clearErrors();
    try {
      const { data: sig } = await axiosClient.get(`/video/create/${problemId}`);

      const formData = new FormData();
      formData.append("file", f);
      formData.append("signature", sig.signature);
      formData.append("timestamp", sig.timestamp);
      formData.append("public_id", sig.public_id);
      formData.append("api_key", sig.api_key);

      const { data: cloud } = await axios.post(sig.upload_url, formData, {
        onUploadProgress: (e) => e.total && setProgress(Math.round((e.loaded * 100) / e.total)),
      });

      const { data: saved } = await axiosClient.post("/video/save", {
        problemId,
        cloudinaryPublicId: cloud.public_id,
        secureUrl: cloud.secure_url,
        duration: cloud.duration,
      });

      setUploaded(saved.videoSolution);
      reset();
    } catch (err) {
      setError("root", { type: "manual", message: errorMessage(err, "Upload failed. Try again.") });
    } finally {
      setUploading(false);
    }
  };

  const fileRules = register("videoFile", {
    validate: (files) => {
      const f = files?.[0];
      if (!f) return "Choose a video file";
      if (!f.type.startsWith("video/")) return "That file isn't a video";
      if (f.size > MAX) return "Videos must be 100 MB or smaller";
      return true;
    },
  });

  return (
    <AdminShell title="Upload video" description={title ? `Walkthrough video for "${title}".` : "Walkthrough video for this problem."}>
      <form onSubmit={handleSubmit(onSubmit)} className="max-w-xl space-y-5">
        <label
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault(); setDragging(false);
            if (e.dataTransfer.files?.length) setValue("videoFile", e.dataTransfer.files, { shouldValidate: true });
          }}
          className={`block cursor-pointer rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
            dragging ? "border-accent bg-accent/5" : errors.videoFile ? "border-hard/60" : "border-line hover:border-line-strong"
          } ${uploading ? "pointer-events-none opacity-60" : ""}`}>
          <input type="file" accept="video/*" className="sr-only" disabled={uploading} {...fileRules} />
          {file ? (
            <>
              <Film className="mx-auto text-accent" />
              <p className="font-medium mt-3 truncate">{file.name}</p>
              <p className="text-sm text-muted">{formatFileSize(file.size)}. Choose a different file if you need to.</p>
            </>
          ) : (
            <>
              <UploadCloud className="mx-auto text-faint" />
              <p className="font-medium mt-3">Drop a video here, or choose a file</p>
              <p className="text-sm text-muted">MP4, MOV or WebM, up to 100 MB</p>
            </>
          )}
        </label>
        {errors.videoFile && <p className="hint-error -mt-3">{errors.videoFile.message}</p>}

        {uploading && (
          <div>
            <div className="flex justify-between text-sm mb-1.5">
              <span className="text-muted">{progress < 100 ? "Uploading" : "Saving"}</span>
              <span className="font-mono">{progress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-raised overflow-hidden">
              <div className="h-full bg-accent transition-[width]" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {errors.root && <Notice>{errors.root.message}</Notice>}
        {uploaded && (
          <Notice tone="success">
            Uploaded. The video is {formatDuration(uploaded.duration)} long and now shows on the problem's Editorial tab.
          </Notice>
        )}

        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary" disabled={uploading}>
            {uploading ? <><Spinner /> Uploading</> : "Upload video"}
          </button>
          <NavLink to="/admin/video" className="btn btn-ghost">Back to videos</NavLink>
        </div>
      </form>
    </AdminShell>
  );
}

export default AdminUpload;
