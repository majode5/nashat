/** Client-safe API of the messaging feature. */
export { MESSAGE_MAX_LENGTH, messageNotice, messagePreview, messagesBasePath } from "./domain/messaging";
export type * from "./types";
export { conversationLockAction, moderateMessageAction } from "./actions/messaging.actions";
export { AskInstructorForm, type AskInstructorFormProps } from "./components/ask-instructor-form";
export { AutoRefresh } from "./components/auto-refresh";
export { ConversationList } from "./components/conversation-list";
export { MessageComposer } from "./components/message-composer";
export { MessageThread, flagLabels } from "./components/message-thread";
export { ConversationView } from "./components/conversation-view";
export { MessagesInbox } from "./components/messages-inbox";
export { AskInstructorCta } from "./components/ask-instructor-cta";
