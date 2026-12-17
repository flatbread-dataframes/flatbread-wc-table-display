import { isSeparator } from "../markers.js"

export class BaseTableBuilder {
    constructor(data, options) {
        this.data = data
        this.options = options
    }

    // MARK: build
    getBaseStyles() {
        return `
            *,
            *::before,
            *::after {
                box-sizing: border-box
            }
            table {
                border-collapse: separate;
                border-spacing: 0;
                cursor: var(--cursor, auto);
            }
            tbody th { text-align: left }
            td { text-align: right }
            th, td { padding: .25em .5em }
            .columnLabel { text-align: right }
            [data-dtype="str"] { text-align: left }
        `
    }

    buildTable() {
        this.marginEdgeCols = this.getMarginEdgeCols()
        return `
            <table part="table">
                <thead>${this.buildThead()}</thead>
                <tbody>${this.buildBody()}</tbody>
            </table>
        `
    }

    buildThead() {
        throw new Error("buildThead must be implemented by child class")
    }

    buildBody() {
        throw new Error("buildTbody must be implemented by child class")
    }

    // MARK: cell
    buildCell(value, irow, icol, indexValue) {
        const formattedValue = this.getFormattedValue(value, icol)
        const attributes = this.getCellAttributes(irow, icol, indexValue)
        const part = this.getCellPart(value)
        return `<td ${attributes} part="${part}">${formattedValue}</td>`
    }

    /**
     * Builds a data cell that holds no value, such as the cells next to a
     * section header. Keeps the column attributes, skips formatting.
     * @param {number} icol - Column position
     * @returns {string} HTML string for the cell
     */
    buildEmptyCell(icol) {
        const attributes = this.getCellAttributes(null, icol)
        return `<td ${attributes} part="data-cell"></td>`
    }

    getFormattedValue(value, icol) {
        const attrs = this.data.columns.attrs[icol]
        const formatOptions = attrs.formatOptions ?? this.options
        return this.formatValue(value, attrs.dtype, formatOptions)
    }

    getCellAttributes(irow, icol, indexValue) {
        const attrs = this.data.columns.attrs[icol]

        const dataAttributes = {
            "data-col": icol,
            "data-groups": attrs.groups.join(" "),
            "data-dtype": attrs.dtype
        }

        const edgeAttributes = {
            "index-edge": icol === 0,
            "column-edge": this.data.columns.edges.slice(1).includes(icol),
            "margin-edge-idx": this.testMarginEdge(indexValue),  // ← changed
            "margin-edge-col": this.marginEdgeCols.includes(icol),
        }

        return this.buildAttributeString({ ...dataAttributes, ...edgeAttributes })
    }

    buildAttributeString(attributes) {
        return Object.entries(attributes)
            .map(([key, value]) => this.formatAttribute(key, value))
            .filter(Boolean)
            .join(" ")
    }

    formatAttribute(key, value) {
        if (value === null || value === undefined) {
            return ""
        }

        if (typeof value === "boolean") {
            return value ? key : ""
        }

        return `${key}="${value}"`
    }

    getCellPart(value) {
        const parts = ["data-cell"]

        if (this.testMarginEdge(value)) {
            parts.push("margin-cell")
        }
        if (isSeparator(value)) {
            parts.push("separator-cell")
        }

        return parts.join(" ")
    }

    // MARK: formatting
    formatValue(value, dtype, formatOptions) {
        if (isSeparator(value)) {
            return this.options.truncation.separator
        }
        if (value === null || Number.isNaN(value)) {
            return this.options.naRep
        }
        if (!dtype) return value

        const formatters = {
            int: this.formatNumber.bind(this),
            float: this.formatNumber.bind(this),
            datetime: this.formatDatetime.bind(this),
            date: this.formatDate.bind(this),
            default: value => value.toString()
        }

        return (formatters[dtype] || formatters.default)(value, formatOptions)
    }

    /**
     * Formats a column header label. Labels are shown as is, without dtype formatting.
     * @param {*} value - The label
     * @returns {string} Display string for the label
     */
    formatLabel(value) {
        if (isSeparator(value)) {
            return this.options.truncation.separator
        }
        return value ?? ""
    }

    formatNumber(value, options) {
        return value.toLocaleString(this.options.locale, options)
    }

    formatDatetime(value, options) {
        return new Date(value).toLocaleString(this.options.locale, options)
    }

    formatDate(value, options) {
        // Don't add dateStyle if individual components are specified
        const hasIndividualComponents = options && (
            'year' in options || 'month' in options || 'day' in options ||
            'hour' in options || 'minute' in options || 'second' in options
        )

        const dateOptions = hasIndividualComponents
            ? options
            : { dateStyle: "short", ...options }

        return new Date(value).toLocaleDateString(this.options.locale, dateOptions)
    }

    // MARK: tests
    testMarginEdge(value) {
        return Array.isArray(value)
            ? value.some(v => this.options.marginLabels.includes(v))
            : this.options.marginLabels.includes(value)
    }

    getMarginEdgeCols() {
        const cols = []
        this.data.columns.values.forEach((value, icol) => {
            for (let level = 0; level < value.length; level++) {
                if (!this.options.marginLabels.includes(value[level])) continue
                if (this.data.columns.spans[level].some(s => s.iloc === icol)) {
                    cols.push(icol)
                    break
                }
            }
        })
        return cols
    }
}
