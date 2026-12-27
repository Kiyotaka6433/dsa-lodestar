// Writes the two VS Code colour themes from the palettes below. The colours match the Lodestar pages (extension/media/look.css).
//   node tools/build-themes.mjs           writes extension/themes
//   node tools/build-themes.mjs --check   fails when the files are out of date
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const LIGHT = {
  bg: '#fcf7ec', side: '#f5eddf', raised: '#fffdf8', chosen: '#ecdde6', hover: '#f0e6d6', edge: '#ddd3c3', soft: '#ebe2d3', active: '#f6eddc',
  text: '#45403d', strong: '#1f1b22', code: '#2b2530', select: '#8d3f6a1f', mute: '#6b645f', faint: '#9b9088',
  main: '#5c2149', mainHover: '#74305e', onMain: '#fffaf0', mark: '#b98a2e',
  bar: '#4a1c3c', barText: '#fbefdc', barMute: '#cfb1c4', barMark: '#ffca59',
  comment: '#6b625b', keyword: '#8a2f66', fn: '#855312', type: '#1b6b62', string: '#2f6f45', number: '#a9481f', prop: '#6a4a8f',
  red: '#a5323a', green: '#2f6f45', yellow: '#855312', orange: '#a9481f', purple: '#6a4a8f', teal: '#1b6b62', pink: '#8d3f6a',
  black: '#1f1b22', white: '#6b645f', whiteBright: '#45403d', shadow: '#5c214922',
};
const DARK = {
  bg: '#0e0d10', side: '#131216', raised: '#17161b', chosen: '#33291a', hover: '#1f1d24', edge: '#34313b', soft: '#25232b', active: '#17161b',
  text: '#d3ced9', strong: '#f6f3ec', code: '#ddd8e1', select: '#8d7cae47', mute: '#a39dab', faint: '#6f6978',
  main: '#ffca59', mainHover: '#ffd884', onMain: '#221a08', mark: '#c4963a',
  bar: '#131216', barText: '#d3ced9', barMute: '#8d8796', barMark: '#ffca59',
  comment: '#a099a9', keyword: '#dd9dc3', fn: '#f0c674', type: '#86cabf', string: '#a3cda9', number: '#f2ab80', prop: '#c4b8e0',
  red: '#ff9092', green: '#7fd6a0', yellow: '#ecd08a', orange: '#ffab78', purple: '#c9bdea', teal: '#7ad3c6', pink: '#e69aca',
  black: '#34313b', white: '#d3ced9', whiteBright: '#f6f3ec', shadow: '#00000080',
};

const colors = (p, dark) => {
  const none = '#00000000', chosen = { bg: p.chosen, fg: dark ? p.main : p.strong };
  return {
    foreground: p.text, descriptionForeground: p.mute, disabledForeground: p.faint, errorForeground: p.red, focusBorder: p.main + '99', 'icon.foreground': p.mute, 'selection.background': p.main + '33', 'widget.border': p.edge, 'widget.shadow': p.shadow, 'sash.hoverBorder': p.mark,
    'editor.background': p.bg, 'editor.foreground': p.code, 'editorLineNumber.foreground': p.faint, 'editorLineNumber.activeForeground': p.main, 'editorCursor.foreground': p.main, 'editor.selectionBackground': p.select, 'editor.inactiveSelectionBackground': p.select.slice(0, 7) + '26', 'editor.selectionHighlightBackground': p.select.slice(0, 7) + '26', 'editor.wordHighlightBackground': p.select.slice(0, 7) + '26', 'editor.wordHighlightStrongBackground': p.select.slice(0, 7) + '38',
    'editor.findMatchBackground': p.mark + '77', 'editor.findMatchHighlightBackground': p.mark + '3d', 'editor.lineHighlightBackground': p.active, 'editor.lineHighlightBorder': none, 'editorBracketMatch.background': p.main + '1f', 'editorBracketMatch.border': p.main + '80', 'editorIndentGuide.background1': p.soft, 'editorIndentGuide.activeBackground1': p.mark, 'editorRuler.foreground': p.soft, 'editorWhitespace.foreground': p.edge, 'editorCodeLens.foreground': p.mute, 'editorInlayHint.foreground': p.mute, 'editorInlayHint.background': p.soft + '99',
    ...Object.fromEntries([p.keyword, p.fn, p.type, p.prop, p.number, p.string].map((c, i) => ['editorBracketHighlight.foreground' + (i + 1), c])), 'editorBracketHighlight.unexpectedBracket.foreground': p.red,
    'editorError.foreground': p.red, 'editorWarning.foreground': p.orange, 'editorInfo.foreground': p.teal, 'editorHint.foreground': p.mute, 'editorGutter.addedBackground': p.green, 'editorGutter.modifiedBackground': p.mark, 'editorGutter.deletedBackground': p.red, 'editorOverviewRuler.border': none, 'editorLink.activeForeground': p.main,
    'editorStickyScroll.background': p.bg, 'editorStickyScrollHover.background': p.hover, 'editorStickyScroll.shadow': p.shadow,
    'editorWidget.background': p.raised, 'editorWidget.border': p.edge, 'editorHoverWidget.background': p.raised, 'editorHoverWidget.border': p.edge, 'editorSuggestWidget.background': p.raised, 'editorSuggestWidget.border': p.edge, 'editorSuggestWidget.foreground': p.text, 'editorSuggestWidget.selectedBackground': chosen.bg, 'editorSuggestWidget.selectedForeground': chosen.fg, 'editorSuggestWidget.highlightForeground': p.main, 'editorSuggestWidget.focusHighlightForeground': p.main,
    'editorGroup.border': p.edge, 'editorGroup.dropBackground': p.main + '1f', 'editorGroupHeader.tabsBackground': p.side, 'editorGroupHeader.tabsBorder': p.edge, 'editorGroupHeader.noTabsBackground': p.bg,
    'tab.border': none, 'tab.activeBackground': p.bg, 'tab.activeForeground': p.strong, 'tab.activeBorderTop': p.main, 'tab.selectedBorderTop': p.main, 'tab.selectedBackground': p.bg, 'tab.selectedForeground': p.strong, 'tab.inactiveBackground': p.side, 'tab.inactiveForeground': p.mute, 'tab.hoverBackground': p.hover, 'tab.hoverForeground': p.strong, 'tab.unfocusedActiveBorderTop': p.edge, 'tab.lastPinnedBorder': p.edge,
    'breadcrumb.background': p.bg, 'breadcrumb.foreground': p.mute, 'breadcrumb.focusForeground': p.strong, 'breadcrumb.activeSelectionForeground': p.main, 'breadcrumbPicker.background': p.raised,
    'activityBar.background': p.bar, 'activityBar.foreground': p.barMark, 'activityBar.inactiveForeground': p.barMute, 'activityBar.activeBorder': p.barMark, 'activityBar.activeBackground': p.barMark + '1a', 'activityBar.border': dark ? p.edge : p.bar, 'activityBarBadge.background': p.barMark, 'activityBarBadge.foreground': '#221a08', 'activityBarTop.foreground': p.main, 'activityBarTop.inactiveForeground': p.mute, 'activityBarTop.activeBorder': p.main,
    // VS Code's newer design has its own names for the parts it draws differently
    'modernActivityBarItem.activeForeground': p.barMark, 'modernActivityBarItem.activeBackground': p.barMark + '24', 'modernActivityBarItem.hoverForeground': dark ? p.strong : p.barText, 'modernActivityBarItem.hoverBackground': p.barMark + '14', 'modernActivityBar.border': dark ? p.edge : p.bar, 'modernUI.shellBackground': p.side, 'modernSideBar.background': p.side, 'modernSideBar.foreground': p.text, 'modernSideBar.border': p.edge, 'modernPanel.border': p.edge, 'surface.border': p.edge,
    'sideBar.background': p.side, 'sideBar.foreground': p.text, 'sideBar.border': p.edge, 'sideBarTitle.foreground': p.strong, 'sideBarSectionHeader.background': p.side, 'sideBarSectionHeader.foreground': p.strong, 'sideBarSectionHeader.border': p.edge, 'sideBarStickyScroll.background': p.side,
    'list.activeSelectionBackground': chosen.bg, 'list.activeSelectionForeground': chosen.fg, 'list.activeSelectionIconForeground': chosen.fg, 'list.inactiveSelectionBackground': p.hover, 'list.inactiveSelectionForeground': p.strong, 'list.hoverBackground': p.hover, 'list.hoverForeground': p.strong, 'list.focusOutline': p.main + '4d', 'list.highlightForeground': p.main, 'list.errorForeground': p.red, 'list.warningForeground': p.orange, 'tree.indentGuidesStroke': p.edge,
    'titleBar.activeBackground': p.side, 'titleBar.activeForeground': p.text, 'titleBar.inactiveBackground': p.side, 'titleBar.inactiveForeground': p.mute, 'titleBar.border': p.edge, 'commandCenter.background': p.raised, 'commandCenter.foreground': p.text, 'commandCenter.border': p.edge, 'commandCenter.activeBackground': p.raised, 'commandCenter.activeForeground': p.strong, 'commandCenter.activeBorder': p.main,
    'statusBar.background': p.bar, 'statusBar.foreground': p.barText, 'statusBar.border': dark ? p.edge : p.bar, 'statusBar.noFolderBackground': p.bar, 'statusBar.noFolderForeground': p.barText, 'statusBar.debuggingBackground': p.barMark, 'statusBar.debuggingForeground': '#221a08', 'statusBarItem.hoverBackground': p.barMark + '26', 'statusBarItem.hoverForeground': dark ? p.strong : '#ffffff', 'statusBarItem.remoteBackground': p.barMark, 'statusBarItem.remoteForeground': '#221a08', 'statusBarItem.prominentBackground': p.barMark + '26', 'statusBarItem.prominentForeground': p.barText, 'statusBarItem.errorBackground': '#8f2932', 'statusBarItem.errorForeground': '#ffffff', 'statusBarItem.warningBackground': '#7c4a12', 'statusBarItem.warningForeground': '#ffffff',
    'panel.background': p.bg, 'panel.border': p.edge, 'panelTitle.activeBorder': p.main, 'panelTitle.activeForeground': p.strong, 'panelTitle.inactiveForeground': p.mute, 'panelSectionHeader.background': p.side,
    'input.background': p.raised, 'input.border': p.edge, 'input.foreground': p.strong, 'input.placeholderForeground': p.mute, 'inputOption.activeBackground': p.main + '26', 'inputOption.activeBorder': p.main, 'inputOption.activeForeground': p.strong, 'inputValidation.errorBackground': p.raised, 'inputValidation.errorBorder': p.red, 'inputValidation.warningBackground': p.raised, 'inputValidation.warningBorder': p.orange, 'inputValidation.infoBackground': p.raised, 'inputValidation.infoBorder': p.teal,
    'dropdown.background': p.raised, 'dropdown.border': p.edge, 'dropdown.foreground': p.strong, 'checkbox.background': p.raised, 'checkbox.border': p.mute, 'checkbox.foreground': p.main,
    'quickInput.background': p.raised, 'quickInput.foreground': p.text, 'quickInputList.focusBackground': chosen.bg, 'quickInputList.focusForeground': chosen.fg, 'quickInputList.focusIconForeground': chosen.fg, 'quickInputTitle.background': p.side, 'pickerGroup.foreground': p.main, 'pickerGroup.border': p.edge, 'keybindingLabel.background': p.side, 'keybindingLabel.foreground': p.text, 'keybindingLabel.border': p.edge, 'keybindingLabel.bottomBorder': p.edge,
    'button.background': p.main, 'button.foreground': p.onMain, 'button.hoverBackground': p.mainHover, 'button.secondaryBackground': p.soft, 'button.secondaryForeground': p.strong, 'button.secondaryHoverBackground': p.edge, 'badge.background': p.main, 'badge.foreground': p.onMain, 'progressBar.background': p.mark,
    'scrollbar.shadow': p.shadow, 'scrollbarSlider.background': p.mute + '33', 'scrollbarSlider.hoverBackground': p.mute + '59', 'scrollbarSlider.activeBackground': p.mute + '80',
    'notifications.background': p.raised, 'notifications.foreground': p.text, 'notifications.border': p.edge, 'notificationToast.border': p.edge, 'notificationCenterHeader.background': p.side, 'notificationLink.foreground': p.main, 'notificationsErrorIcon.foreground': p.red, 'notificationsWarningIcon.foreground': p.orange, 'notificationsInfoIcon.foreground': p.teal,
    'textLink.foreground': p.main, 'textLink.activeForeground': p.mainHover, 'textCodeBlock.background': p.side, 'textPreformat.foreground': p.orange, 'textPreformat.background': p.soft, 'textBlockQuote.background': p.side, 'textBlockQuote.border': p.mark, 'textSeparator.foreground': p.edge, 'welcomePage.tileBackground': p.raised, 'welcomePage.tileBorder': p.edge,
    'terminal.background': p.bg, 'terminal.foreground': p.code, 'terminalCursor.foreground': p.main, 'terminal.selectionBackground': p.select, 'terminalStickyScroll.background': p.side,
    ...Object.fromEntries(Object.entries({ Black: p.black, Red: p.red, Green: p.green, Yellow: p.yellow, Blue: p.purple, Magenta: p.pink, Cyan: p.teal, White: p.white }).flatMap(([k, c]) => [['terminal.ansi' + k, c], ['terminal.ansiBright' + k, k === 'White' ? p.whiteBright : k === 'Black' ? p.mute : c]])),
    'diffEditor.insertedTextBackground': p.green + '26', 'diffEditor.removedTextBackground': p.red + '26', 'diffEditor.insertedLineBackground': p.green + '14', 'diffEditor.removedLineBackground': p.red + '14',
    'gitDecoration.addedResourceForeground': p.green, 'gitDecoration.modifiedResourceForeground': p.yellow, 'gitDecoration.untrackedResourceForeground': p.green, 'gitDecoration.deletedResourceForeground': p.red, 'gitDecoration.ignoredResourceForeground': p.faint, 'gitDecoration.conflictingResourceForeground': p.pink,
    'debugToolBar.background': p.raised, 'debugToolBar.border': p.edge, 'debugIcon.breakpointForeground': p.red, 'debugIcon.startForeground': p.green, 'editor.stackFrameHighlightBackground': p.mark + '33', 'editor.focusedStackFrameHighlightBackground': p.green + '26', 'testing.iconPassed': p.green, 'testing.iconFailed': p.red,
    'minimap.selectionHighlight': p.main + '66', 'peekView.border': p.main, 'peekViewEditor.background': p.raised, 'peekViewResult.background': p.side, 'peekViewResult.selectionBackground': chosen.bg, 'peekViewResult.selectionForeground': chosen.fg, 'peekViewTitle.background': p.side, 'peekViewTitleLabel.foreground': p.strong, 'peekViewTitleDescription.foreground': p.mute,
    'charts.red': p.red, 'charts.green': p.green, 'charts.yellow': p.yellow, 'charts.orange': p.orange, 'charts.blue': p.purple, 'charts.purple': p.pink, 'charts.foreground': p.text, 'charts.lines': p.edge,
    'errorLens.errorForeground': p.red, 'errorLens.errorBackground': p.red + '12', 'errorLens.warningForeground': p.orange, 'errorLens.warningBackground': p.orange + '10', 'errorLens.infoForeground': p.teal, 'errorLens.hintForeground': p.mute,
    'settings.headerForeground': p.strong, 'settings.modifiedItemIndicator': p.mark, 'settings.focusedRowBackground': p.active, 'settings.rowHoverBackground': p.active,
    'menu.background': p.raised, 'menu.foreground': p.text, 'menu.border': p.edge, 'menu.selectionBackground': chosen.bg, 'menu.selectionForeground': chosen.fg, 'menu.separatorBackground': p.edge, 'menubar.selectionBackground': p.hover, 'menubar.selectionForeground': p.strong, 'toolbar.hoverBackground': p.hover,
  };
};
const rule = (name, scope, foreground, fontStyle) => ({ name, scope, settings: { ...(foreground && { foreground }), ...(fontStyle !== undefined && { fontStyle }) } });
const tokens = (p) => [
  rule('Comments', ['comment', 'punctuation.definition.comment'], p.comment, 'italic'),
  rule('Keywords', ['keyword', 'storage', 'storage.type', 'storage.modifier', 'keyword.operator.new', 'keyword.operator.logical.python', 'keyword.other'], p.keyword),
  rule('Built-in types', ['storage.type.primitive', 'storage.type.built-in', 'storage.type.generic', 'storage.type.java', 'storage.type.object', 'support.type', 'support.class', 'entity.name.type', 'entity.name.class', 'entity.name.namespace', 'entity.other.inherited-class'], p.type),
  rule('Operators and brackets', ['keyword.operator', 'punctuation', 'meta.brace'], p.text),
  rule('Text', ['string', 'constant.other.symbol', 'punctuation.definition.string'], p.string),
  rule('Escapes', ['constant.character.escape', 'constant.other.placeholder'], p.number),
  rule('Numbers and constants', ['constant.numeric', 'constant.language', 'keyword.other.unit', 'variable.other.constant'], p.number),
  rule('This', ['variable.language'], p.keyword, 'italic'),
  rule('Functions', ['entity.name.function', 'support.function', 'meta.function-call.generic'], p.fn),
  rule('Variables', ['variable', 'meta.definition.variable', 'variable.other'], p.code),
  rule('Parameters', ['variable.parameter'], p.code, 'italic'),
  rule('Properties', ['variable.other.property', 'variable.other.object.property', 'support.type.property-name', 'variable.other.member', 'meta.object-literal.key'], p.prop),
  rule('Preprocessor and annotations', ['meta.preprocessor', 'keyword.control.directive', 'punctuation.definition.directive', 'storage.type.annotation', 'punctuation.definition.annotation', 'entity.name.function.decorator'], p.pink),
  rule('Tags', ['entity.name.tag', 'punctuation.definition.tag'], p.keyword),
  rule('Attributes', ['entity.other.attribute-name'], p.fn),
  rule('Headings', ['markup.heading', 'entity.name.section', 'punctuation.definition.heading'], p.main, 'bold'),
  rule('Bold', ['markup.bold'], p.strong, 'bold'),
  rule('Italic', ['markup.italic'], undefined, 'italic'),
  rule('Inline code', ['markup.inline.raw', 'markup.fenced_code'], p.orange),
  rule('Links', ['markup.underline.link', 'string.other.link'], p.prop),
  rule('Quotes', ['markup.quote'], p.mute, 'italic'),
  rule('List marks', ['punctuation.definition.list.begin.markdown'], p.mark),
  rule('Errors', ['invalid'], p.red),
];
const semantic = (p) => ({ class: p.type, interface: p.type, enum: p.type, struct: p.type, type: p.type, typeParameter: p.type, namespace: p.type, function: p.fn, method: p.fn, macro: p.pink, enumMember: p.number, property: p.prop, variable: p.code, parameter: { foreground: p.code, italic: true }, keyword: p.keyword, modifier: p.keyword, annotation: p.pink });

const check = process.argv.includes('--check'), dir = new URL('../extension/themes/', import.meta.url);
mkdirSync(dir, { recursive: true });
let old = 0;
for (const [file, name, type, p] of [['lodestar-light.json', 'Lodestar Light', 'light', LIGHT], ['lodestar-dark.json', 'Lodestar Dark', 'dark', DARK]]) {
  const text = JSON.stringify({ $schema: 'vscode://schemas/color-theme', name, type, semanticHighlighting: true, colors: colors(p, type === 'dark'), semanticTokenColors: semantic(p), tokenColors: tokens(p) }, null, 2) + '\n', at = new URL(file, dir);
  if (!check) writeFileSync(at, text);
  else { let was = ''; try { was = readFileSync(at, 'utf8').replace(/\r\n/g, '\n'); } catch { /* not written yet */ } if (was !== text) { old = 1; console.error(file + ' is out of date. Run: node tools/build-themes.mjs'); } }
}
process.exitCode = old;
