import * as React from 'react';

import { cx } from '../../Stylesheet/runtime';
import { stylesheet } from '../../Stylesheet/stylesheet';

export enum FlexDirection {
  ROW = 'FlexRow',
  COLUMN = 'FlexColumn',
}

type Props = Readonly<{
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  direction?: FlexDirection;
}>;

export default function Flex({
  children,
  className,
  style = {},
  direction = FlexDirection.ROW,
}: Props) {
  return (
    <div
      style={{ ...style }}
      className={cx(styles.flex, className, styles[direction])}
    >
      {children}
    </div>
  );
}

const styles = /* @__PURE__ */ (() =>
  stylesheet.create({
    flex: {
      display: 'flex',
    },
    [FlexDirection.ROW]: {
      flexDirection: 'row',
    },
    [FlexDirection.COLUMN]: {
      flexDirection: 'column',
    },
  }))();
