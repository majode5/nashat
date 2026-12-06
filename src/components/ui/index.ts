/**
 * Generic, presentation-only UI primitives (the design system).
 * Rules: no data fetching, no business logic, no feature imports — data comes
 * in through props (enforced by ESLint, see eslint.config.mjs).
 */
export { Alert, type AlertProps } from "./alert";
export { Avatar, getInitials, type AvatarProps } from "./avatar";
export { BidiText } from "./bidi-text";
export { Badge, badgeVariants, type BadgeProps, type BadgeTone } from "./badge";
export {
  Button,
  LinkButton,
  buttonVariants,
  type ButtonProps,
  type ButtonVariantProps,
  type LinkButtonProps,
} from "./button";
export { Card, CardBody, CardDescription, CardFooter, CardHeader, CardTitle } from "./card";
export { Checkbox, type CheckboxProps } from "./checkbox";
export { EmptyState, type EmptyStateProps } from "./empty-state";
export { FormField, type FieldControlProps, type FormFieldProps } from "./form-field";
export { Input, fieldBaseClasses, type InputProps } from "./input";
export { RatingStars, type RatingStarsProps } from "./rating-stars";
export { Select, type SelectOption, type SelectProps } from "./select";
export { Separator } from "./separator";
export { Skeleton } from "./skeleton";
export { Spinner } from "./spinner";
export { Textarea, type TextareaProps } from "./textarea";
