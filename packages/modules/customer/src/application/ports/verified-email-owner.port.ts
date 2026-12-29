export interface IVerifiedEmailOwner {
  ownsVerifiedEmail(userId: string, email: string): Promise<boolean>;
}
