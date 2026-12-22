import { ActionIcon } from "@mantine/core";
import { X } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import type { DraftImage } from "../../model/comments/comment-images";

type DraftImagesProps = {
  readonly disabled: boolean;
  readonly images: readonly DraftImage[];
  readonly onRemove: (name: string) => void;
};

/** 送る前の画像の一覧。 */
export function DraftImages({ disabled, images, onRemove }: DraftImagesProps) {
  return (
    images.length > 0 && (
      <ul aria-label={t("添付する画像")} className="comment-draft-images">
        {images.map(({ label, name, url }) => (
          <li key={name}>
            <img alt={label} src={url} title={label} />
            <ActionIcon
              aria-label={t("画像「{0}」を外す", label)}
              color="dark"
              disabled={disabled}
              radius="xl"
              size={20}
              variant="filled"
              onClick={() => {
                onRemove(name);
              }}
            >
              <X size={12} />
            </ActionIcon>
          </li>
        ))}
      </ul>
    )
  );
}
