"use client";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useImageCrop } from "@/components/admin/image-crop-dialog";
import { UploadMessage, UploadProgress, useFilePicker } from "@/components/upload/upload-control";
import { cn } from "@/lib/utils";
import type { FileUpload } from "@pkka/api";
import { IMAGE_UPLOAD, type LabelledUploadRule } from "@pkka/domain";
import { FileHandler } from "@tiptap/extension-file-handler";
import { Image } from "@tiptap/extension-image";
import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Redo2,
  TextQuote,
  Undo2,
} from "lucide-react";
import { useEffect, useRef } from "react";

function ToolbarTip({ label, children }: { label: string; children: React.ReactElement }) {
  return (
    <Tooltip disableHoverableContent>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** The picker of each editor that takes pictures, kept current by the editor's component. */
const imageFileHandlers = new WeakMap<Editor, (file: File) => Promise<void>>();

/**
 * A pasted or dropped picture is uploaded and inserted like one picked with the button. Cells
 * copied from a spreadsheet or text from Word come with a picture of themselves; that paste is
 * the text, so it is inserted as such and nothing is uploaded.
 */
const ImageFiles = FileHandler.configure({
  allowedMimeTypes: [...IMAGE_UPLOAD.contentTypes],
  consumePasteEvent: true,
  onPaste: (editor, files, html) => {
    if (html && hasText(html)) editor.commands.insertContent(withoutPictures(html));
    else void imageFileHandlers.get(editor)?.(files[0]);
  },
  onDrop: (editor, files, pos) => {
    editor.commands.setTextSelection(pos);
    void imageFileHandlers.get(editor)?.(files[0]);
  },
});

function hasText(html: string) {
  return Boolean(new DOMParser().parseFromString(html, "text/html").body.textContent?.trim());
}

/** Text copied from a web page carries that page's pictures; only uploaded pictures belong in ours. */
function withoutPictures(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("img, picture").forEach((picture) => picture.remove());
  return doc.body.innerHTML;
}

type MarkdownEditorProps = {
  initialContent: string;
  onChange: (markdown: string) => void;
  className?: string;
  ariaLabel?: string;
  /**
   * Turns on the "insert picture" button. The upload is owned by the form, so it can hold off
   * saving while a picture is in flight.
   */
  imageUpload?: { upload: FileUpload; rule: LabelledUploadRule };
};

export function MarkdownEditor({
  initialContent,
  onChange,
  className,
  ariaLabel = "Treść wpisu",
  imageUpload,
}: MarkdownEditorProps) {
  // A picture uploaded in this session is shown from a local preview URL, because only the API
  // can sign a URL for the stored file. What leaves the editor names it by its object key.
  const uploadedImages = useRef(new Map<string, string>());

  useEffect(() => {
    const previews = uploadedImages.current;
    return () => previews.forEach((_objectKey, previewUrl) => URL.revokeObjectURL(previewUrl));
  }, []);

  const toStoredMarkdown = (markdown: string) => {
    let stored = markdown;
    uploadedImages.current.forEach((objectKey, previewUrl) => {
      stored = stored.replaceAll(previewUrl, objectKey);
    });
    return stored;
  };

  const editor = useEditor({
    extensions: [
      // those 2 are not supported by portable markdown, let's not use them
      StarterKit.configure({ underline: false, strike: false }),
      // Always on, so pictures already in the content survive an edit even without the button.
      Image,
      Markdown,
      ...(imageUpload ? [ImageFiles] : []),
    ],
    content: initialContent,
    contentType: "markdown",
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange(toStoredMarkdown(editor.getMarkdown())),
    editorProps: {
      transformPastedHTML: withoutPictures,
      attributes: {
        class: "focus:outline-none min-h-64 px-4 py-3",
        "aria-label": ariaLabel,
      },
    },
  });

  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor?.isActive("bold") ?? false,
      italic: editor?.isActive("italic") ?? false,
      code: editor?.isActive("code") ?? false,
      h1: editor?.isActive("heading", { level: 1 }) ?? false,
      h2: editor?.isActive("heading", { level: 2 }) ?? false,
      h3: editor?.isActive("heading", { level: 3 }) ?? false,
      h4: editor?.isActive("heading", { level: 4 }) ?? false,
      h5: editor?.isActive("heading", { level: 5 }) ?? false,
      h6: editor?.isActive("heading", { level: 6 }) ?? false,
      bulletList: editor?.isActive("bulletList") ?? false,
      orderedList: editor?.isActive("orderedList") ?? false,
      blockquote: editor?.isActive("blockquote") ?? false,
      canUndo: editor?.can().undo() ?? false,
      canRedo: editor?.can().redo() ?? false,
    }),
  });

  // The same picking and messages as every other upload button; only the button differs.
  const pictureCrop = useImageCrop("picture");
  const imagePicker = useFilePicker({
    upload: imageUpload?.upload,
    rule: imageUpload?.rule,
    prepare: pictureCrop.prepare,
    onUploaded: (objectKey, file) => {
      if (!editor) return;
      const previewUrl = URL.createObjectURL(file);
      uploadedImages.current.set(previewUrl, objectKey);
      editor.chain().focus().setImage({ src: previewUrl, alt: "" }).run();
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (imageUpload && !imageUpload.upload.isUploading)
      imageFileHandlers.set(editor, imagePicker.pick);
    else imageFileHandlers.delete(editor);
  });

  if (!editor) {
    return <div className={cn("bg-muted/40 min-h-80 animate-pulse rounded-lg", className)} />;
  }

  const marks = [
    {
      icon: Bold,
      label: "Pogrubienie",
      active: state?.bold,
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      icon: Italic,
      label: "Kursywa",
      active: state?.italic,
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      icon: Code,
      label: "Kod",
      active: state?.code,
      run: () => editor.chain().focus().toggleCode().run(),
    },
  ];

  const blocks = [
    {
      icon: Heading1,
      label: "Nagłówek 1",
      active: state?.h1,
      run: () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
    },
    {
      icon: Heading2,
      label: "Nagłówek 2",
      active: state?.h2,
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      icon: Heading3,
      label: "Nagłówek 3",
      active: state?.h3,
      run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      icon: Heading4,
      label: "Nagłówek 4",
      active: state?.h4,
      run: () => editor.chain().focus().toggleHeading({ level: 4 }).run(),
    },
    {
      icon: Heading5,
      label: "Nagłówek 5",
      active: state?.h5,
      run: () => editor.chain().focus().toggleHeading({ level: 5 }).run(),
    },
    {
      icon: Heading6,
      label: "Nagłówek 6",
      active: state?.h6,
      run: () => editor.chain().focus().toggleHeading({ level: 6 }).run(),
    },
    {
      icon: List,
      label: "Lista punktowana",
      active: state?.bulletList,
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      icon: ListOrdered,
      label: "Lista numerowana",
      active: state?.orderedList,
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      icon: TextQuote,
      label: "Cytat",
      active: state?.blockquote,
      run: () => editor.chain().focus().toggleBlockquote().run(),
    },
  ];

  return (
    <div className={cn("border-border bg-background rounded-lg border", className)}>
      <div className="border-border flex flex-wrap items-center gap-1 border-b p-1.5">
        {marks.map(({ icon: Icon, label, active, run }) => (
          <ToolbarTip key={label} label={label}>
            <Toggle size="sm" aria-label={label} pressed={active} onPressedChange={run}>
              <Icon />
            </Toggle>
          </ToolbarTip>
        ))}
        <Separator orientation="vertical" className="mx-1" />
        {blocks.map(({ icon: Icon, label, active, run }) => (
          <ToolbarTip key={label} label={label}>
            <Toggle size="sm" aria-label={label} pressed={active} onPressedChange={run}>
              <Icon />
            </Toggle>
          </ToolbarTip>
        ))}
        {imageUpload ? (
          <>
            <Separator orientation="vertical" className="mx-1" />
            {imagePicker.fileInput}
            <ToolbarTip label="Wstaw zdjęcie">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Wstaw zdjęcie"
                disabled={imageUpload.upload.isUploading}
                onClick={imagePicker.open}
              >
                <ImagePlus />
              </Button>
            </ToolbarTip>
            {imageUpload.upload.isUploading ? (
              <UploadProgress upload={imageUpload.upload} className="h-8 min-w-48" />
            ) : null}
          </>
        ) : null}
        <Separator orientation="vertical" className="mx-1" />
        <ToolbarTip label="Cofnij">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Cofnij"
            disabled={!state?.canUndo}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo2 />
          </Button>
        </ToolbarTip>
        <ToolbarTip label="Ponów">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Ponów"
            disabled={!state?.canRedo}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo2 />
          </Button>
        </ToolbarTip>
      </div>
      {imagePicker.message ? (
        <UploadMessage message={imagePicker.message} className="border-border border-b px-4 py-2" />
      ) : null}
      <EditorContent editor={editor} className="rich-text space-y-5 leading-8" />
      {pictureCrop.dialog}
    </div>
  );
}
