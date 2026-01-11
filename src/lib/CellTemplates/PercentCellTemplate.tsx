import * as React from "react";

import { getCellProperty } from "../Functions/getCellProperty";
import { keyCodes } from "../Functions/keyCodes";
import { Cell, CellTemplate, Compatible, Uncertain, UncertainCompatible } from "../Model/PublicModel";
import {
  inNumericKey,
  isNavigationKey,
  isNumpadNumericKey,
  isAllowedOnNumberTypingKey,
  isCharAllowedOnNumberInput,
  isFunctionKey,
} from "./keyCodeCheckings";
import { getCharFromKey } from "./getCharFromKeyCode";
import { parseLocaleNumber } from "../Functions/parseLocaleNumber";

export interface PercentCell extends Cell {
  type: "percent";
  value: number;
  format?: Intl.NumberFormat;
  validator?: (value: number) => boolean;
  nanToZero?: boolean;
  hideZero?: boolean;
  errorMessage?: string;
}

export class PercentCellTemplate implements CellTemplate<PercentCell> {
  private wasEscKeyPressed = false;

  getCompatibleCell(uncertainCell: Uncertain<PercentCell>): Compatible<PercentCell> {
    let value: number;
    try {
      value = getCellProperty(uncertainCell, "value", "number");
    } catch (error) {
      value = NaN;
    }
    const numberFormat = uncertainCell.format || new Intl.NumberFormat(window.navigator.language, { style: "percent" });
    const displayValue = uncertainCell.nanToZero && Number.isNaN(value) ? 0 : value;
    const text =
      Number.isNaN(displayValue) || (uncertainCell.hideZero && displayValue === 0)
        ? ""
        : numberFormat.format(displayValue);
    return { ...uncertainCell, value: displayValue, text };
  }

  handleKeyDown(
    cell: Compatible<PercentCell>,
    keyCode: number,
    ctrl: boolean,
    shift: boolean,
    alt: boolean,
    key: string,
    capsLock: boolean
  ): { cell: Compatible<PercentCell>; enableEditMode: boolean } {
    if (isNumpadNumericKey(keyCode)) keyCode -= 48;
    if (isFunctionKey(keyCode)) {
      if (keyCode === keyCodes.F2) return { cell, enableEditMode: true };
      return { cell, enableEditMode: false };
    }

    const char = getCharFromKey(key);

    if (!ctrl && isCharAllowedOnNumberInput(char)) {
      const value = Number(char);

      if (Number.isNaN(value) && isCharAllowedOnNumberInput(char))
        return { cell: { ...this.getCompatibleCell({ ...cell, value }), text: char }, enableEditMode: true };
      return { cell: this.getCompatibleCell({ ...cell, value }), enableEditMode: true };
    }

    return {
      cell,
      enableEditMode: keyCode === keyCodes.POINTER || keyCode === keyCodes.ENTER,
    };
  }

  update(cell: Compatible<PercentCell>, cellToMerge: UncertainCompatible<PercentCell>): Compatible<PercentCell> {
    return this.getCompatibleCell({ ...cell, value: cellToMerge.value });
  }

  private getTextFromCharCode = (cellText: string): string => {
    switch (cellText.charCodeAt(0)) {
      case keyCodes.DASH:
      case keyCodes.FIREFOX_DASH:
      case keyCodes.SUBTRACT:
        return "-";
      case keyCodes.COMMA:
        return ",";
      case keyCodes.PERIOD:
      case keyCodes.DECIMAL:
        return ".";
      default:
        return cellText;
    }
  };

  getClassName(cell: Compatible<PercentCell>, isInEditMode: boolean): string {
    const isValid = cell.validator?.(cell.value) ?? true;
    const className = cell.className || "";
    return `${!isValid ? "rg-invalid" : ""} ${className}`;
  }

  render(
    cell: Compatible<PercentCell>,
    isInEditMode: boolean,
    onCellChanged: (cell: Compatible<PercentCell>, commit: boolean) => void
  ): React.ReactNode {
    if (!isInEditMode) {
      const isValid = cell.validator?.(cell.value) ?? true;
      const textToDisplay = !isValid && cell.errorMessage ? cell.errorMessage : cell.text;
      return textToDisplay;
    }

    const locale = cell.format ? cell.format.resolvedOptions().locale : window.navigator.languages[0];
    const format = new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 20 });

    return (
      <input
        className="rg-input"
        inputMode="decimal"
        ref={(input) => {
          if (input) {
            input.focus();
            input.setSelectionRange(input.value.length, input.value.length);
          }
        }}
        defaultValue={Number.isNaN(cell.value) ? this.getTextFromCharCode(cell.text) : format.format(cell.value * 100)}
        onChange={(e) =>
          onCellChanged(this.getCompatibleCell({ ...cell, value: parseLocaleNumber(e.currentTarget.value) / 100 }), false)
        }
        onBlur={(e) => {
          onCellChanged(
            this.getCompatibleCell({ ...cell, value: parseLocaleNumber(e.currentTarget.value) / 100 }),
            !this.wasEscKeyPressed
          );
          this.wasEscKeyPressed = false;
        }}
        onKeyDown={(e) => {
          if (
            inNumericKey(e.keyCode) ||
            isNavigationKey(e.keyCode) ||
            isAllowedOnNumberTypingKey(e.keyCode) ||
            ((e.ctrlKey || e.metaKey) && e.keyCode === keyCodes.KEY_A)
          )
            e.stopPropagation();
          if (
            !inNumericKey(e.keyCode) &&
            !isNavigationKey(e.keyCode) &&
            !isCharAllowedOnNumberInput(getCharFromKey(e.key))
          )
            e.preventDefault();
          if (e.keyCode === keyCodes.ESCAPE) this.wasEscKeyPressed = true;
        }}
        onCopy={(e) => e.stopPropagation()}
        onCut={(e) => e.stopPropagation()}
        onPaste={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      />
    );
  }
}
