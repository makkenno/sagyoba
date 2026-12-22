/**
 * 値の取り違えと、別々の関心事を1つの型に編み込むこと（complect）を防ぐ、Oxlint の規則。
 * card-learning のサーバーの規則を写した。違反は、はじめから0件にして、通常の検査でエラーにする。
 *
 * - `no-primitive-domain-types`：domain・application・shared の型に、素の string や number を使わない。
 * - `refine-field-presence`・`boolean-flag-with-optional`・`unreachable-error`：complect の症状。
 */
import { definePlugin } from "@oxlint/plugins";

import { booleanFlagWithOptionalRule } from "./complect/boolean-flag-with-optional.ts";
import { refineFieldPresenceRule } from "./complect/refine-field-presence.ts";
import { unreachableErrorRule } from "./complect/unreachable-error.ts";
import { noPrimitiveDomainTypesRule } from "./no-primitive-domain-types.ts";

export default definePlugin({
  meta: { name: "typed-values" },
  rules: {
    "boolean-flag-with-optional": booleanFlagWithOptionalRule,
    "no-primitive-domain-types": noPrimitiveDomainTypesRule,
    "refine-field-presence": refineFieldPresenceRule,
    "unreachable-error": unreachableErrorRule,
  },
});
